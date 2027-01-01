"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function ApprovedAccessGuard() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [message, setMessage] = useState("Checking account access...");

  useEffect(() => {
    let active = true;

    async function checkAccess() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.replace("/login");
          return;
        }

        if (!user.email_confirmed_at) {
          if (active) {
            setMessage("Please verify your email before continuing.");
          }

          await supabase.auth.signOut();
          router.replace("/login");
          return;
        }

        const { data, error } = await supabase
          .from("user_access")
          .select("approval_status, email_verified_at")
          .eq("user_id", user.id)
          .maybeSingle();

        if (error) throw error;

        if (
          !data ||
          data.approval_status !== "approved" ||
          !data.email_verified_at
        ) {
          const blockedMessage =
            data?.approval_status === "rejected"
              ? "Your account access has been rejected."
              : "Your account is pending admin approval.";

          if (active) {
            setMessage(blockedMessage);
          }

          await supabase.auth.signOut();
          router.replace("/login");
          return;
        }

        if (active) {
          setChecking(false);
        }
      } catch (error) {
        console.error("Access verification failed:", error);

        if (active) {
          setMessage("Unable to verify account access. Please login again.");
        }

        await supabase.auth.signOut();
        router.replace("/login");
      }
    }

    checkAccess();

    return () => {
      active = false;
    };
  }, [router]);

  if (!checking) return null;

  return (
    <div className="fixed inset-0 z-[99999] flex min-h-screen items-center justify-center bg-slate-950 p-6 text-white">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7 text-center">
        <div className="mx-auto mb-5 h-10 w-10 animate-spin rounded-full border-4 border-slate-700 border-t-blue-500" />

        <h2 className="text-xl font-bold">
          PageFlow Pro Security
        </h2>

        <p className="mt-3 text-sm leading-6 text-slate-300">
          {message}
        </p>
      </div>
    </div>
  );
}