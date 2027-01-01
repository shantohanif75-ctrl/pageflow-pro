"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Sparkles,
  WandSparkles,
  Save,
  Eye,
  Loader2,
  Zap,
  ExternalLink,
} from "lucide-react";

import { supabase } from "@/lib/supabase";
import { saveDatabasePage } from "@/lib/database";
import ApprovedAccessGuard from "../components/approved-access-guard";

type Usage = {
  used: number;
  limit: number;
  remaining: number;
};

export default function AIStudioPage() {
  const router = useRouter();

  const [offerUrl, setOfferUrl] = useState("");
  const [offerDetails, setOfferDetails] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [pageStyle, setPageStyle] = useState(
    "Modern and professional"
  );

  const [html, setHtml] = useState("");
  const [usage, setUsage] = useState<Usage>({
    used: 0,
    limit: 5,
    remaining: 5,
  });

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const slugPreview =
    typeof window !== "undefined" && customSlug.trim()
      ? `${window.location.origin}/p/${customSlug.trim()}`
      : "";

  async function verifyApprovedAccess() {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) throw authError;

    if (!user || !user.email_confirmed_at) {
      await supabase.auth.signOut();
      router.replace("/login");
      throw new Error("Please verify your email and login again.");
    }

    const { data: access, error: accessError } = await supabase
      .from("user_access")
      .select("approval_status, email_verified_at")
      .eq("user_id", user.id)
      .maybeSingle();

    if (accessError) throw accessError;

    if (
      !access ||
      access.approval_status !== "approved" ||
      !access.email_verified_at
    ) {
      await supabase.auth.signOut();
      router.replace("/login");
      throw new Error("Your account is not approved by the admin.");
    }

    return user;
  }

  useEffect(() => {
    let active = true;

    async function loadUsage() {
      try {
        await verifyApprovedAccess();

        const { data, error } = await supabase.rpc(
          "get_ai_generation_usage"
        );

        if (error) throw error;

        if (active && data) {
          setUsage(data as Usage);
        }
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Could not load AI usage."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadUsage();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        router.replace("/login");
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  async function generateLandingPage() {
    if (generating) return;

    if (!offerUrl.trim() || !offerDetails.trim()) {
      setMessage("Please enter the offer URL and offer details.");
      return;
    }

    setGenerating(true);
    setMessage("");
    setHtml("");

    try {
      const user = await verifyApprovedAccess();

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session || session.user.id !== user.id) {
        router.replace("/login");
        return;
      }

      const response = await fetch("/api/ai-generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          offerUrl,
          offerDetails,
          pageStyle,
        }),
      });

      const data = await response.json();

      if (data.usage) {
        setUsage(data.usage);
      }

      if (!response.ok) {
        throw new Error(data.error || "AI generation failed.");
      }

      if (!data.html || typeof data.html !== "string") {
        throw new Error("AI did not return valid HTML. Please try again.");
      }

      setHtml(data.html);
      setMessage("Your landing page has been generated successfully!");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function saveToEditor() {
    if (!html || saving) return;

    setSaving(true);
    setMessage("");

    try {
      const user = await verifyApprovedAccess();

      const page = await saveDatabasePage({
        userId: user.id,
        name: "AI Landing Page",
        code: html,
        slug: customSlug.trim() || undefined,
      });

      router.push(`/editor?id=${encodeURIComponent(page.id)}`);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save your landing page."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="animate-spin text-blue-600" size={30} />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <ApprovedAccessGuard />

      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <ArrowLeft size={21} />
          </Link>

          <div>
            <h1 className="flex items-center gap-2 text-lg font-extrabold">
              <Sparkles className="text-purple-600" size={21} />
              AI Studio
            </h1>
            <p className="text-xs text-slate-400">
              Create landing pages with AI
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-purple-50 px-4 py-2 text-sm font-bold text-purple-700">
          <Zap size={17} />
          {usage.remaining} / {usage.limit} generations left
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
        <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-purple-950 p-6 text-white sm:p-8">
          <div className="flex items-center gap-2 text-purple-300">
            <WandSparkles size={22} />
            <span className="text-sm font-bold">
              PAGEFLOW PRO AI
            </span>
          </div>

          <h2 className="mt-4 text-2xl font-extrabold sm:text-3xl">
            Build your landing page with AI
          </h2>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
            Describe your offer, choose a design style and let AI
            create a responsive landing page for you.
          </p>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h3 className="mb-5 text-lg font-extrabold">
              Landing Page Instructions
            </h3>

            <label className="mb-2 block text-sm font-bold">
              Custom URL Slug (Optional)
            </label>

            <div className="mb-2 flex items-center overflow-hidden rounded-xl border border-slate-200">
              <span className="whitespace-nowrap bg-slate-100 px-3 py-3 text-sm text-slate-500">
                /p/
              </span>

              <input
                value={customSlug}
                onChange={(e) => {
                  setCustomSlug(e.target.value);
                  setMessage("");
                }}
                placeholder="grocery500"
                maxLength={60}
                className="min-w-0 flex-1 px-3 py-3 text-sm outline-none focus:border-purple-500"
              />
            </div>

            <p className="mb-2 text-xs text-slate-500">
              2–60 lowercase letters, numbers or hyphens. Leave blank for automatic URL.
            </p>

            {slugPreview && (
              <p className="mb-5 break-all text-sm text-purple-600">
                URL Preview: {slugPreview}
              </p>
            )}

            <label className="mb-2 block text-sm font-bold">
              Offer URL
            </label>

            <input
              value={offerUrl}
              onChange={(e) => setOfferUrl(e.target.value)}
              placeholder="https://example.com/offer"
              className="mb-5 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-purple-500"
            />

            <label className="mb-2 block text-sm font-bold">
              Offer Details
            </label>

            <textarea
              value={offerDetails}
              onChange={(e) => setOfferDetails(e.target.value)}
              placeholder="Enter the offer name, GEO, age requirements, benefits, payout-related details and other important information..."
              rows={7}
              className="mb-5 w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-purple-500"
            />

            <label className="mb-2 block text-sm font-bold">
              Design Style
            </label>

            <select
              value={pageStyle}
              onChange={(e) => setPageStyle(e.target.value)}
              className="mb-6 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
            >
              <option>Modern and professional</option>
              <option>Premium gold and black</option>
              <option>Clean and minimal</option>
              <option>Colorful and attractive</option>
              <option>Corporate business</option>
              <option>High-converting promotional</option>
            </select>

            <button
              onClick={generateLandingPage}
              disabled={generating || usage.remaining <= 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-purple-600 px-5 py-4 text-sm font-extrabold text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {generating ? (
                <>
                  <Loader2 className="animate-spin" size={19} />
                  Generating Landing Page...
                </>
              ) : (
                <>
                  <Sparkles size={19} />
                  Generate Landing Page
                </>
              )}
            </button>

            {usage.remaining <= 0 && (
              <p className="mt-3 text-center text-sm font-semibold text-red-500">
                Your daily generation limit has been reached.
              </p>
            )}

            <p className="mt-3 text-center text-xs text-slate-400">
              Maximum 5 generations per user per UTC day.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-lg font-extrabold">
                <Eye size={19} className="text-purple-600" />
                Live Preview
              </h3>

              {html && (
                <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-600">
                  Generated
                </span>
              )}
            </div>

            {html ? (
              <iframe
                title="AI landing page preview"
                srcDoc={html}
                sandbox="allow-scripts"
                className="h-[550px] w-full rounded-xl border border-slate-200 bg-white"
              />
            ) : (
              <div className="flex h-[550px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                <Sparkles size={40} className="text-purple-400" />
                <h4 className="mt-4 font-bold">
                  Your preview will appear here
                </h4>
                <p className="mt-2 text-sm text-slate-400">
                  Enter your offer details and generate your first
                  AI landing page.
                </p>
              </div>
            )}

            {html && (
              <button
                onClick={saveToEditor}
                disabled={saving}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-bold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="animate-spin" size={18} />
                ) : (
                  <Save size={18} />
                )}
                {saving ? "Saving..." : "Save to Landing Page Editor"}
                <ExternalLink size={16} />
              </button>
            )}
          </div>
        </section>

        {message && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm font-medium text-slate-700">
            {message}
          </div>
        )}
      </div>
    </main>
  );
}