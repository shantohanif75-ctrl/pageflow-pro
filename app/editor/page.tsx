"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Code2,
  Eye,
  Save,
  Monitor,
  Smartphone,
  Tablet,
  CheckCircle,
  Globe,
  Copy,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  getDatabasePage,
  saveDatabasePage,
  publishDatabasePage,
} from "@/lib/database";
import ApprovedAccessGuard from "../components/approved-access-guard";

const DEFAULT_CODE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My Landing Page</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      text-align: center;
      padding: 50px 20px;
      background: #f8fafc;
    }
    h1 { color: #2563eb; }
    button {
      padding: 12px 24px;
      background: #2563eb;
      color: white;
      border: none;
      border-radius: 8px;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <h1>Welcome to My Landing Page</h1>
  <p>Your landing page starts here.</p>
  <button>Get Started</button>
</body>
</html>`;

export default function EditorPage() {
  const router = useRouter();

  const [code, setCode] = useState(DEFAULT_CODE);
  const [pageName, setPageName] = useState("My Landing Page");
  const [pageId, setPageId] = useState("");
  const [pageSlug, setPageSlug] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [device, setDevice] = useState("desktop");
  const [saved, setSaved] = useState(false);
  const [published, setPublished] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [message, setMessage] = useState("");

  const publicUrl =
    typeof window !== "undefined" && pageSlug
      ? `${window.location.origin}/p/${pageSlug}`
      : "";

  const slugPreview =
    typeof window !== "undefined" && customSlug.trim()
      ? `${window.location.origin}/p/${customSlug.trim()}`
      : "";

  // Verify that the signed-in user has approved access.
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
      throw new Error("Your account does not have approved access.");
    }

    return user;
  }

  useEffect(() => {
    let active = true;

    async function loadEditor() {
      try {
        const user = await verifyApprovedAccess();

        const params = new URLSearchParams(window.location.search);
        const id = params.get("id");

        if (id) {
          const page = await getDatabasePage(id);

          if (!page || page.user_id !== user.id) {
            throw new Error("Landing page not found.");
          }

          if (!active) return;

          setPageId(page.id);
          setPageSlug(page.slug);
          setCustomSlug(page.slug);
          setPageName(page.name);
          setCode(page.code);
          setSaved(true);
          setPublished(page.status === "published");
        }
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Unable to load landing page."
          );
        }
      } finally {
        if (active) setLoaded(true);
      }
    }

    loadEditor();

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

  function updateCode(value: string) {
    setCode(value);
    setSaved(false);
    setPublished(false);
    setMessage("");
  }

  async function saveDraft() {
    if (saving || publishing) return;

    setSaving(true);
    setMessage("");

    try {
      const user = await verifyApprovedAccess();

      const page = await saveDatabasePage({
        id: pageId || undefined,
        userId: user.id,
        name: pageName,
        code,
        slug: pageId ? undefined : customSlug.trim() || undefined,
      });

      setPageId(page.id);
      setPageSlug(page.slug);
      setCustomSlug(page.slug);
      setPageName(page.name);
      setSaved(true);
      setPublished(page.status === "published");
      setMessage("Your landing page was saved successfully.");

      window.history.replaceState(
        {},
        "",
        `/editor?id=${encodeURIComponent(page.id)}`
      );
    } catch (error) {
      setSaved(false);
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save page. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish() {
    if (saving || publishing) return;

    setPublishing(true);
    setMessage("");

    try {
      const user = await verifyApprovedAccess();

      const page = await saveDatabasePage({
        id: pageId || undefined,
        userId: user.id,
        name: pageName,
        code,
        slug: pageId ? undefined : customSlug.trim() || undefined,
      });

      const publishedPage = await publishDatabasePage(
        page.id,
        user.id
      );

      setPageId(publishedPage.id);
      setPageSlug(publishedPage.slug);
      setCustomSlug(publishedPage.slug);
      setPageName(publishedPage.name);
      setSaved(true);
      setPublished(true);
      setMessage("Your landing page is now published!");

      window.history.replaceState(
        {},
        "",
        `/editor?id=${encodeURIComponent(publishedPage.id)}`
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not publish page. Please try again."
      );
    } finally {
      setPublishing(false);
    }
  }

  async function copyPublicUrl() {
    if (!publicUrl) return;

    try {
      await navigator.clipboard.writeText(publicUrl);
      setMessage("Public URL copied!");
    } catch {
      setMessage("Could not copy URL. Please copy it manually.");
    }
  }

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        Loading editor...
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100">
      <ApprovedAccessGuard />

      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/")}
            className="text-slate-500"
            aria-label="Back to dashboard"
          >
            <ArrowLeft size={21} />
          </button>

          <div>
            <h1 className="font-bold">Landing Page Editor</h1>
            <p className="text-xs text-slate-400">
              Single Code Editor
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={saveDraft}
            disabled={saving || publishing || !loaded}
            className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
          >
            {saved ? <CheckCircle size={16} /> : <Save size={16} />}
            {saving ? "Saving..." : "Save Draft"}
          </button>

          <button
            onClick={handlePublish}
            disabled={saving || publishing || !loaded}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
          >
            <Globe size={16} />
            {publishing
              ? "Publishing..."
              : published
              ? "Update Publish"
              : "Publish Page"}
          </button>
        </div>
      </header>

      <div className="border-b bg-white px-4 py-4">
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Landing Page Name
        </label>

        <input
          type="text"
          value={pageName}
          onChange={(event) => {
            setPageName(event.target.value);
            setSaved(false);
            setPublished(false);
            setMessage("");
          }}
          placeholder="Enter landing page name"
          className="w-full max-w-xl rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-500"
        />

        <label className="mb-2 mt-4 block text-sm font-semibold text-slate-700">
          Custom URL Slug
        </label>

        <div className="flex w-full max-w-xl items-center overflow-hidden rounded-lg border border-slate-300 bg-white">
          <span className="whitespace-nowrap bg-slate-100 px-3 py-3 text-sm text-slate-500">
            /p/
          </span>

          <input
            type="text"
            value={customSlug}
            disabled={!!pageId}
            onChange={(event) => {
              setCustomSlug(event.target.value);
              setSaved(false);
              setPublished(false);
              setMessage("");
            }}
            placeholder="shell300"
            maxLength={60}
            className="min-w-0 flex-1 px-3 py-3 text-sm outline-none disabled:bg-slate-100 disabled:text-slate-500"
          />
        </div>

        <p className="mt-2 max-w-xl text-xs text-slate-500">
          Use 2–60 lowercase letters, numbers or hyphens. Leave blank to generate automatically.
          {pageId ? " Existing page URLs cannot be changed." : ""}
        </p>

        {!pageId && slugPreview && (
          <p className="mt-2 max-w-xl break-all text-sm text-blue-600">
            URL Preview: {slugPreview}
          </p>
        )}

        {published && publicUrl && (
          <div className="mt-4 max-w-xl rounded-xl border border-green-200 bg-green-50 p-4">
            <p className="mb-2 text-sm font-bold text-green-700">
              Your page is published!
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={publicUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 flex-1 break-all text-sm text-blue-700 underline"
              >
                {publicUrl}
              </a>

              <button
                onClick={copyPublicUrl}
                className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-bold text-green-700"
              >
                <Copy size={15} />
                Copy URL
              </button>
            </div>
          </div>
        )}

        {message && (
          <p className="mt-3 text-sm text-blue-600">
            {message}
          </p>
        )}
      </div>

      <div className="grid min-h-[calc(100vh-150px)] grid-cols-1 lg:grid-cols-2">
        <section className="flex min-h-[500px] flex-col border-r bg-white">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-2 font-bold">
              <Code2 size={18} className="text-blue-600" />
              HTML / CSS / JavaScript
            </div>

            <span className="text-xs text-slate-400">
              {saved ? "Draft saved" : "Unsaved changes"}
            </span>
          </div>

          <textarea
            value={code}
            onChange={(event) => updateCode(event.target.value)}
            spellCheck={false}
            aria-label="Landing page source code"
            className="min-h-[450px] flex-1 resize-none bg-slate-950 p-5 font-mono text-sm leading-6 text-green-300 outline-none"
          />
        </section>

        <section className="flex min-h-[500px] flex-col bg-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-3">
            <div className="flex items-center gap-2 font-bold">
              <Eye size={18} className="text-blue-600" />
              Live Preview
            </div>

            <div className="flex gap-1">
              {[
                { name: "desktop", icon: Monitor },
                { name: "tablet", icon: Tablet },
                { name: "mobile", icon: Smartphone },
              ].map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.name}
                    onClick={() => setDevice(item.name)}
                    aria-label={`${item.name} preview`}
                    className={`rounded-lg p-2 ${
                      device === item.name
                        ? "bg-blue-50 text-blue-600"
                        : "text-slate-400"
                    }`}
                  >
                    <Icon size={19} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-1 justify-center overflow-auto p-4">
            <div
              className={`h-full min-h-[450px] w-full overflow-hidden rounded-xl border bg-white shadow-sm ${
                device === "mobile"
                  ? "max-w-[375px]"
                  : device === "tablet"
                  ? "max-w-[768px]"
                  : "max-w-full"
              }`}
            >
              <iframe
                title="Landing page preview"
                sandbox="allow-scripts"
                srcDoc={code}
                className="h-full min-h-[450px] w-full border-0"
              />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}