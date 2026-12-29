"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  ArrowLeft,
  Eye,
  MousePointerClick,
  Globe,
  Smartphone,
  Monitor,
  Tablet,
  RefreshCw,
  ExternalLink,
  Printer,
} from "lucide-react";

type EventRow = {
  page_id: string;
  event_type: string;
  source: string | null;
  device: string | null;
  country: string | null;
  created_at: string;
};

type PageRow = {
  id: string;
  name: string;
  slug: string;
  status: string;
};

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

  async function loadReport() {
    try {
      setLoading(true);
      setError("");

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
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
            "page_id, event_type, source, device, country, created_at"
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
  }, [id]);

  const views = events.filter((e) => e.event_type === "page_view");
  const clicks = events.filter((e) => e.event_type === "click");

  const sources = countBy(views, "source");
  const countries = countBy(views, "country");
  const devices = countBy(views, "device");

  const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));

    const key = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");

    const count = views.filter((event) => {
      const eventDate = new Date(event.created_at);
      const eventKey = [
        eventDate.getFullYear(),
        String(eventDate.getMonth() + 1).padStart(2, "0"),
        String(eventDate.getDate()).padStart(2, "0"),
      ].join("-");

      return eventKey === key;
    }).length;

    return {
      label: date.toLocaleDateString("en", { weekday: "short" }),
      count,
    };
  });

  const maxViews = Math.max(...lastSevenDays.map((d) => d.count), 1);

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
      <div className="mx-auto max-w-6xl">

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600"
          >
            <ArrowLeft size={18} />
            Dashboard
          </Link>

          <div className="flex gap-2">
            <button
              onClick={loadReport}
              className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-semibold"
            >
              <RefreshCw size={16} />
              Refresh
            </button>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              <Printer size={16} />
              Print Report
            </button>
          </div>
        </div>

        <section className="mb-7 rounded-2xl bg-slate-950 p-6 text-white sm:p-8">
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
              {views.filter((e) => e.device === "Mobile").length}
            </p>
          </div>

        </section>

        <section className="mb-7 rounded-2xl border bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-5 text-lg font-bold">
            Daily Page Views — Last 7 Days
          </h2>

          <div className="flex h-48 items-end gap-3">
            {lastSevenDays.map((day) => (
              <div
                key={day.label}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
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
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Direct / Unknown</span>
                <strong>
                  {number(
                    views.filter(
                      (e) =>
                        !e.source ||
                        e.source === "Direct" ||
                        e.source === "Unknown"
                    ).length
                  )}
                </strong>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Facebook</span>
                <strong>
                  {number(
                    views.filter((e) =>
                      (e.source || "").toLowerCase().includes("facebook")
                    ).length
                  )}
                </strong>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Google</span>
                <strong>
                  {number(
                    views.filter((e) =>
                      (e.source || "").toLowerCase().includes("google")
                    ).length
                  )}
                </strong>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Instagram</span>
                <strong>
                  {number(
                    views.filter((e) =>
                      (e.source || "").toLowerCase().includes("instagram")
                    ).length
                  )}
                </strong>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Other sources</span>
                <strong>
                  {number(
                    views.filter((e) => {
                      const source = (e.source || "").toLowerCase();
                      return (
                        source !== "direct" &&
                        source !== "unknown" &&
                        !source.includes("facebook") &&
                        !source.includes("google") &&
                        !source.includes("instagram")
                      );
                    }).length
                  )}
                </strong>
              </div>
            </div>
          </section>
        </section>

        <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900">
          Page Views are recorded visits, not verified unique visitors.
          Traffic source and country depend on available browser and hosting
          information. Paid Ads cannot always be distinguished from organic
          traffic without correctly tagged UTM campaign links. This report
          shows recorded page views and clicks, not advertiser-side ad
          impressions or spend.
        </p>

      </div>
    </main>
  );
}