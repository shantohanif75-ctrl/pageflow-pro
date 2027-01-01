"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (error) throw error;

        if (data.session) {
          await supabase.auth.signOut();
        }

        setMessage(
          "Account created. Please verify your email. Your account will remain pending until an admin approves it."
        );
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;

      const user = data.user;

      if (!user.email_confirmed_at) {
        await supabase.auth.signOut();
        setMessage("Please verify your email before logging in.");
        return;
      }

      const { data: access, error: accessError } = await supabase
        .from("user_access")
        .select("approval_status, email_verified_at")
        .eq("user_id", user.id)
        .maybeSingle();

      if (accessError) throw accessError;

      if (!access) {
        await supabase.auth.signOut();
        setMessage("Your account is waiting for admin approval.");
        return;
      }

      if (access.approval_status === "rejected") {
        await supabase.auth.signOut();
        setMessage("Your account access has been rejected by the admin.");
        return;
      }

      if (
        access.approval_status !== "approved" ||
        !access.email_verified_at
      ) {
        await supabase.auth.signOut();
        setMessage("Your email is verified. Your account is waiting for admin approval.");
        return;
      }

      if (user.email?.toLowerCase() === "islamhanif122@gmail.com") {
        router.replace("/admin");
      } else {
        router.replace("/");
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7 shadow-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-black text-white">
            P
          </div>

          <h1 className="text-2xl font-bold text-white">
            PageFlow Pro
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Create and manage your landing pages
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setMessage("");
            }}
            className={`rounded-lg py-2 text-sm font-semibold ${
              mode === "signup"
                ? "bg-blue-600 text-white"
                : "text-slate-400"
            }`}
          >
            Sign Up
          </button>

          <button
            type="button"
            onClick={() => {
              setMode("login");
              setMessage("");
            }}
            className={`rounded-lg py-2 text-sm font-semibold ${
              mode === "login"
                ? "bg-blue-600 text-white"
                : "text-slate-400"
            }`}
          >
            Login
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              Email Address
            </label>

            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              Password
            </label>

            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
            />
          </div>

          {message && (
            <p className="rounded-lg bg-slate-800 p-3 text-sm text-blue-300">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-blue-600 py-3 font-bold text-white hover:bg-blue-500 disabled:opacity-50"
          >
            {loading
              ? "Please wait..."
              : mode === "signup"
              ? "Create Account"
              : "Login"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500">
          Secure authentication powered by Supabase
        </p>
      </div>
    </main>
  );
}