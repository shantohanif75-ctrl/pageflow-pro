"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import CampaignReport from "./campaign-report";
import ApprovedAccessGuard from "../../components/approved-access-guard";
import {
  ArrowLeft,
  Eye,
  MousePointerClick,
  Globe,
  Smartphone,
  RefreshCw,
  ExternalLink,
  Printer,
  CalendarDays,
  Share2,
  Copy,
  X,
} from "lucide-react";

type EventRow = {
  page_id: string;
  event_type: string;
  source: string | null;
  device: string | null;
  country: string | null;
  created_at: string;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_id: string | null;
  utm_content: string | null;
  utm_term: string | null;
};

type PageRow = {
  id: string;
  name: string;
  slug: string;
  status: string;
};

type Preset =
  | "today"
  | "yesterday"
  | "week"
  | "last7"
  | "month"
  | "lastmonth"
  | "all"
  | "custom";

function dateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function countBy(items: EventRow[], field: keyof EventRow) {
  const result: Record<string, number> = {};

  items.forEach((item) => {
    const value = String(item[field] || "Unknown");
    result[value] = (result[value] || 0) + 1;
  });

  return Object.entries(result).sort((a, b) => b[1] - a[1]);
}

function number(value: number) {
  return value.toLocaleString();
}

function Breakdown({
  title,
  items,
  total,
}: {
  title: string;
  items: [string, number][];
  total: number;
}) {
  return (
    <section className="rounded-2xl border bg-white p-5 shadow-sm">
      <h2 className="mb-5 text-lg font-bold">{title}</h2>

      {items.length === 0 ? (
        <p className="py-5 text-center text-sm text-slate-400">
          No data available yet.
        </p>
      ) : (
        <div className="space-y-5">
          {items.map(([name, count]) => (
            <div key={name}>
              <div className="mb-2 flex justify-between gap-3 text-sm">
                <span className="break-all text-slate-600">{name}</span>
                <strong className="shrink-0">
                  {number(count)} (
                  {total ? ((count / total) * 100).toFixed(1) : "0.0"}%)
                </strong>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{
                    width: `${total ? (count / total) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function LandingPageAnalytics() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id || "");

  const [page, setPage] = useState<PageRow | null>(null);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [preset, setPreset] = useState<Preset>("last7");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [shareLoading, setShareLoading] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [shareError, setShareError] = useState("");
  const [showShare, setShowShare] = useState(false);

  async function loadReport() {
    try {
      setLoading(true);
      setError("");

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session) {
        router.replace("/login");
        return;
      }

      // Require confirmed email.
      if (!session.user.email_confirmed_at) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      // Require administrator approval.
      const { data: access, error: accessError } = await supabase
        .from("user_access")
        .select("approval_status, email_verified_at")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (accessError) throw accessError;

      if (
        !access ||
        access.approval_status !== "approved" ||
        !access.email_verified_at
      ) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      const { data: pageData, error: pageError } = await supabase
        .from("landing_pages")
        .select("id, name, slug, status")
        .eq("id", id)
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (pageError) throw pageError;

      if (!pageData) {
        setError("Landing page not found or access denied.");
        return;
      }

      setPage(pageData as PageRow);

      const allEvents: EventRow[] = [];
      let offset = 0;
      const batchSize = 1000;

      while (true) {
        const { data, error: eventError } = await supabase
          .from("analytics_events")
          .select(
            "page_id, event_type, source, device, country, created_at, utm_medium, utm_campaign, utm_id, utm_content, utm_term"
          )
          .eq("page_id", id)
          .order("created_at", { ascending: true })
          .range(offset, offset + batchSize - 1);

        if (eventError) throw eventError;

        const batch = (data || []) as EventRow[];
        allEvents.push(...batch);

        if (batch.length < batchSize) break;
        offset += batchSize;
      }

      setEvents(allEvents);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load report."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReport();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        router.replace("/login");
      }
    });

    return () => subscription.unsubscribe();
  }, [id]);

  function applyPreset(value: Preset) {
    setPreset(value);

    const today = new Date();
    const end = new Date(today);
    const start = new Date(today);

    if (value === "today") {
      // Today only.
    } else if (value === "yesterday") {
      start.setDate(start.getDate() - 1);
      end.setDate(end.getDate() - 1);
    } else if (value === "week") {
      const day = (today.getDay() + 6) % 7;
      start.setDate(today.getDate() - day);
    } else if (value === "last7") {
      start.setDate(today.getDate() - 6);
    } else if (value === "month") {
      start.setDate(1);
    } else if (value === "lastmonth") {
      start.setDate(1);
      start.setMonth(start.getMonth() - 1);
      end.setDate(0);
    } else if (value === "all") {
      setStartDate("");
      setEndDate("");
      return;
    }

    setStartDate(dateKey(start));
    setEndDate(dateKey(end));
  }

  useEffect(() => {
    applyPreset("last7");
  }, []);

  const filteredEvents = useMemo(() => {
    return events.filter((event) => {
      const date = dateKey(new Date(event.created_at));

      if (startDate && date < startDate) return false;
      if (endDate && date > endDate) return false;

      return true;
    });
  }, [events, startDate, endDate]);

  const views = filteredEvents.filter((e) => e.event_type === "page_view");
  const clicks = filteredEvents.filter((e) => e.event_type === "click");

  const sources = countBy(views, "source");
  const countries = countBy(views, "country");
  const devices = countBy(views, "device");

  const facebookViews = views.filter((e) =>
    (e.source || "").toLowerCase().includes("facebook")
  ).length;

  const instagramViews = views.filter((e) =>
    (e.source || "").toLowerCase().includes("instagram")
  ).length;

  const googleViews = views.filter((e) =>
    (e.source || "").toLowerCase().includes("google")
  ).length;

  const daily = useMemo(() => {
    if (!startDate || !endDate) {
      const today = new Date();
      const start = new Date(today);
      start.setDate(today.getDate() - 6);

      return Array.from({ length: 7 }, (_, index) => {
        const date = new Date(start);
        date.setDate(start.getDate() + index);
        const key = dateKey(date);

        return {
          key,
          label: date.toLocaleDateString("en", {
            month: "short",
            day: "numeric",
          }),
          count: views.filter(
            (e) => dateKey(new Date(e.created_at)) === key
          ).length,
        };
      });
    }

    const start = new Date(`${startDate}T12:00:00`);
    const end = new Date(`${endDate}T12:00:00`);
    const days = Math.min(
      Math.max(
        Math.round((end.getTime() - start.getTime()) / 86400000) + 1,
        1
      ),
      90
    );

    return Array.from({ length: days }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const key = dateKey(date);

      return {
        key,
        label: date.toLocaleDateString("en", {
          month: "short",
          day: "numeric",
        }),
        count: views.filter(
          (e) => dateKey(new Date(e.created_at)) === key
        ).length,
      };
    });
  }, [views, startDate, endDate]);

  const maxViews = Math.max(...daily.map((d) => d.count), 1);

  async function createShareLink() {
    try {
      setShareLoading(true);
      setShareError("");
      setShareUrl("");

      const { data, error } = await supabase.rpc(
        "create_landing_page_report_share",
        {
          p_page_id: id,
          p_expires_days: 30,
        }
      );

      if (error) throw error;

      const result = Array.isArray(data) ? data[0] : data;
      const token = result?.token;

      if (!token) {
        throw new Error("Share token was not returned.");
      }

      const url = `${window.location.origin}/shared-report/${token}`;
      setShareUrl(url);
    } catch (err) {
      setShareError(
        err instanceof Error ? err.message : "Unable to create share link."
      );
    } finally {
      setShareLoading(false);
    }
  }

  async function copyShareLink() {
    if (!shareUrl) return;

    try {
      await navigator.clipboard.writeText(shareUrl);
      alert("Share link copied!");
    } catch {
      setShareError("Could not copy automatically. Select and copy the link.");
    }
  }

  async function revokeShareLinks() {
    const confirmed = window.confirm(
      "Revoke all active share links for this landing page?"
    );

    if (!confirmed) return;

    const { error } = await supabase.rpc(
      "revoke_landing_page_report_shares",
      { p_page_id: id }
    );

    if (error) {
      setShareError(error.message);
      return;
    }

    setShareUrl("");
    setShareError("All active share links have been revoked.");
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="font-semibold text-slate-500">Loading report...</p>
      </main>
    );
  }

  if (error || !page) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5">
        <div className="rounded-2xl bg-white p-8 text-center shadow">
          <p className="font-semibold text-red-600">
            {error || "Report unavailable."}
          </p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-xl bg-blue-600 px-5 py-3 text-white"
          >
            Back to Dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 sm:p-8">
      <ApprovedAccessGuard />

      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600"
          >
            <ArrowLeft size={18} />
            Dashboard
          </Link>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={loadReport}
              className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-semibold"
            >
              <RefreshCw size={16} />
              Refresh
            </button>

            <button
              onClick={() => setShowShare(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
            >
              <Share2 size={16} />
              Share Report
            </button>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              <Printer size={16} />
              Print
            </button>
          </div>
        </div>

        <section className="mb-6 rounded-2xl bg-slate-950 p-6 text-white sm:p-8">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-300">
            Landing Page Analytics Report
          </p>

          <h1 className="mt-3 break-words text-2xl font-extrabold sm:text-3xl">
            {page.name}
          </h1>

          <p className="mt-2 break-all text-sm text-slate-400">
            /p/{page.slug}
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs">
              {page.status}
            </span>

            <a
              href={`/p/${page.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold"
            >
              Open Landing Page
              <ExternalLink size={14} />
            </a>
          </div>
        </section>

        <section className="mb-6 rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays className="text-blue-600" />
            <h2 className="text-lg font-bold">Date Range Filter</h2>
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            {([
              ["today", "Today"],
              ["yesterday", "Yesterday"],
              ["week", "This Week"],
              ["last7", "Last 7 Days"],
              ["month", "This Month"],
              ["lastmonth", "Last Month"],
              ["all", "All Time"],
            ] as [Preset, string][]).map(([value, label]) => (
              <button
                key={value}
                onClick={() => applyPreset(value)}
                className={`rounded-xl border px-3 py-2 text-sm font-semibold ${
                  preset === value
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "bg-white text-slate-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-slate-600">
              Start Date
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setPreset("custom");
                  setStartDate(e.target.value);
                }}
                className="mt-2 w-full rounded-xl border p-3 text-slate-900"
              />
            </label>

            <label className="text-sm font-semibold text-slate-600">
              End Date
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setPreset("custom");
                  setEndDate(e.target.value);
                }}
                className="mt-2 w-full rounded-xl border p-3 text-slate-900"
              />
            </label>
          </div>

          {startDate && endDate && startDate > endDate && (
            <p className="mt-3 text-sm text-red-600">
              Start date cannot be after end date.
            </p>
          )}

          <p className="mt-3 text-xs text-slate-500">
            All statistics below use the selected date range.
          </p>
        </section>

        {startDate && endDate && startDate > endDate ? (
          <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Please select a valid date range.
          </p>
        ) : (
          <>
            <section className="mb-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border bg-white p-5 shadow-sm">
                <Eye className="mb-3 text-blue-600" size={24} />
                <p className="text-sm text-slate-500">Page Views</p>
                <p className="mt-1 text-3xl font-extrabold">
                  {number(views.length)}
                </p>
              </div>

              <div className="rounded-2xl border bg-white p-5 shadow-sm">
                <MousePointerClick className="mb-3 text-green-600" size={24} />
                <p className="text-sm text-slate-500">Total Clicks</p>
                <p className="mt-1 text-3xl font-extrabold">
                  {number(clicks.length)}
                </p>
              </div>

              <div className="rounded-2xl border bg-white p-5 shadow-sm">
                <Globe className="mb-3 text-purple-600" size={24} />
                <p className="text-sm text-slate-500">Countries Recorded</p>
                <p className="mt-1 text-3xl font-extrabold">
                  {countries.filter(([name]) => name !== "Unknown").length}
                </p>
              </div>

              <div className="rounded-2xl border bg-white p-5 shadow-sm">
                <Smartphone className="mb-3 text-orange-600" size={24} />
                <p className="text-sm text-slate-500">Mobile Views</p>
                <p className="mt-1 text-3xl font-extrabold">
                  {views.filter((e) =>
                    ["Mobile", "iPhone", "Android Phone"].includes(
                      (e.device || "").trim()
                    )
                  ).length}
                </p>
              </div>
            </section>

            <section className="mb-7 rounded-2xl border bg-white p-5 shadow-sm sm:p-6">
              <h2 className="mb-5 text-lg font-bold">
                Daily Page Views
              </h2>

              <div className="flex h-48 items-end gap-2 overflow-x-auto">
                {daily.map((day) => (
                  <div
                    key={day.key}
                    className="flex h-full min-w-8 flex-1 flex-col items-center justify-end"
                  >
                    <span className="mb-2 text-xs font-bold">
                      {day.count}
                    </span>

                    <div className="flex h-32 w-full items-end">
                      <div
                        className="w-full rounded-t-lg bg-blue-500"
                        style={{
                          height: `${day.count ? Math.max((day.count / maxViews) * 100, 4) : 0}%`,
                        }}
                      />
                    </div>

                    <span className="mt-3 text-xs text-slate-400">
                      {day.label}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <CampaignReport events={filteredEvents} />

            <section className="mb-7 grid gap-5 lg:grid-cols-2">
              <Breakdown
                title="Traffic Sources"
                items={sources}
                total={views.length}
              />
              <Breakdown
                title="Visitor Countries"
                items={countries}
                total={views.length}
              />
              <Breakdown
                title="Devices"
                items={devices}
                total={views.length}
              />

              <section className="rounded-2xl border bg-white p-5 shadow-sm">
                <h2 className="mb-4 text-lg font-bold">Traffic Summary</h2>

                <div className="space-y-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Facebook</span>
                    <strong>{number(facebookViews)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Instagram</span>
                    <strong>{number(instagramViews)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Google</span>
                    <strong>{number(googleViews)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Direct / Unknown</span>
                    <strong>
                      {number(
                        views.filter((e) =>
                          ["direct", "unknown", ""].includes(
                            (e.source || "").toLowerCase()
                          )
                        ).length
                      )}
                    </strong>
                  </div>
                </div>
              </section>
            </section>
          </>
        )}

        <details className="mb-6 rounded-xl border bg-white p-4 text-sm text-slate-600">
          <summary className="cursor-pointer font-semibold">
            Analytics information and limitations
          </summary>
          <p className="mt-3 leading-6">
            Page Views are recorded visits, not verified unique visitors.
            Traffic source and country depend on available browser and
            hosting information. Campaign reports require the correct
            advertising URL parameters. This report does not show
            advertiser-side impressions or advertising spend.
          </p>
        </details>

        {showShare && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold">Share Manager Report</h2>
                <button
                  onClick={() => setShowShare(false)}
                  className="rounded-lg p-2 hover:bg-slate-100"
                  aria-label="Close"
                >
                  <X size={20} />
                </button>
              </div>

              <p className="mb-4 text-sm leading-6 text-slate-600">
                Create a private report link for your manager. It expires
                after 30 days. Anyone with the link can view this report.
              </p>

              <button
                onClick={createShareLink}
                disabled={shareLoading}
                className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white disabled:opacity-50"
              >
                {shareLoading ? "Creating link..." : "Create Share Link"}
              </button>

              {shareUrl && (
                <div className="mt-4">
                  <input
                    readOnly
                    value={shareUrl}
                    className="w-full rounded-xl border bg-slate-50 p-3 text-xs"
                  />
                  <button
                    onClick={copyShareLink}
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 p-3 font-bold text-white"
                  >
                    <Copy size={16} />
                    Copy Share Link
                  </button>
                </div>
              )}

              {shareError && (
                <p className="mt-3 break-words text-sm text-red-600">
                  {shareError}
                </p>
              )}

              <button
                onClick={revokeShareLinks}
                className="mt-4 w-full rounded-xl border border-red-200 p-3 text-sm font-bold text-red-600"
              >
                Revoke All Active Share Links
              </button>

              <p className="mt-3 text-xs text-slate-400">
                Revoking disables all previously created share links for this page.
              </p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}