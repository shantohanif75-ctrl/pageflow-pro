"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Eye,
  MousePointerClick,
  Globe,
  Smartphone,
  CalendarDays,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

type ReportData = {
  name: string;
  slug: string;
  page_views: number;
  clicks: number;
  sources: { name: string; count: number }[];
  countries: { name: string; count: number }[];
  devices: { name: string; count: number }[];
  daily: { date: string; views: number }[];
};

function Breakdown({
  title,
  items,
}: {
  title: string;
  items: { name: string; count: number }[];
}) {
  const total = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <section className="rounded-2xl border bg-white p-5 shadow-sm">
      <h2 className="mb-5 text-lg font-bold">{title}</h2>

      {items.length === 0 ? (
        <p className="text-sm text-slate-400">No data available.</p>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.name}>
              <div className="mb-2 flex justify-between gap-3 text-sm">
                <span className="break-all text-slate-600">
                  {item.name}
                </span>
                <strong>
                  {item.count.toLocaleString()} (
                  {total
                    ? ((item.count / total) * 100).toFixed(1)
                    : "0.0"}
                  %)
                </strong>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{
                    width: `${total ? (item.count / total) * 100 : 0}%`,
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

export default function SharedReportPage() {
  const params = useParams();
  const token = String(params.token || "");

  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  async function loadReport() {
    try {
      setLoading(true);
      setError("");

      const { data, error: rpcError } = await supabase.rpc(
        "get_shared_landing_page_report",
        {
          p_token: token,
          p_start_date: startDate || null,
          p_end_date: endDate || null,
        }
      );

      if (rpcError) throw rpcError;

      if (!data) {
        setReport(null);
        setError(
          "This report link is invalid, expired, or has been revoked."
        );
        return;
      }

      setReport(data as ReportData);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load the shared report."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) loadReport();
  }, [token]);

  const maxViews = Math.max(
    ...(report?.daily || []).map((item) => item.views),
    1
  );

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="font-semibold text-slate-500">
          Loading shared report...
        </p>
      </main>
    );
  }

  if (error || !report) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5">
        <div className="w-full max-w-md rounded-2xl border bg-white p-7 text-center shadow-sm">
          <AlertTriangle
            className="mx-auto mb-4 text-amber-500"
            size={38}
          />
          <h1 className="text-xl font-bold">Report Unavailable</h1>
          <p className="mt-3 break-words text-sm text-slate-500">
            {error || "This shared report cannot be opened."}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 sm:p-8">
      <div className="mx-auto max-w-6xl">

        <header className="mb-6 rounded-2xl bg-slate-950 p-6 text-white sm:p-8">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-300">
            Shared Analytics Report
          </p>

          <h1 className="mt-3 break-words text-2xl font-extrabold sm:text-3xl">
            {report.name}
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Landing Page: /p/{report.slug}
          </p>

          <p className="mt-5 inline-block rounded-full bg-white/10 px-3 py-1 text-xs">
            Read-only manager access
          </p>
        </header>

        <section className="mb-6 rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays className="text-blue-600" />
            <h2 className="text-lg font-bold">Report Date Range</h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-slate-600">
              Start Date
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-2 w-full rounded-xl border p-3 text-slate-900"
              />
            </label>

            <label className="text-sm font-semibold text-slate-600">
              End Date
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-2 w-full rounded-xl border p-3 text-slate-900"
              />
            </label>
          </div>

          {startDate && endDate && startDate > endDate && (
            <p className="mt-3 text-sm text-red-600">
              Start date cannot be after end date.
            </p>
          )}

          <button
            onClick={loadReport}
            disabled={Boolean(startDate && endDate && startDate > endDate)}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 font-bold text-white disabled:opacity-50 sm:w-auto"
          >
            <RefreshCw size={16} />
            Apply Date Filter
          </button>

          <button
            onClick={() => {
              setStartDate("");
              setEndDate("");
              setTimeout(loadReport, 0);
            }}
            className="mt-3 w-full rounded-xl border px-4 py-3 text-sm font-semibold sm:ml-2 sm:mt-0 sm:w-auto"
          >
            All Time
          </button>
        </section>

        <section className="mb-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <Eye className="mb-3 text-blue-600" size={24} />
            <p className="text-sm text-slate-500">Page Views</p>
            <p className="mt-1 text-3xl font-extrabold">
              {report.page_views.toLocaleString()}
            </p>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <MousePointerClick
              className="mb-3 text-green-600"
              size={24}
            />
            <p className="text-sm text-slate-500">Total Clicks</p>
            <p className="mt-1 text-3xl font-extrabold">
              {report.clicks.toLocaleString()}
            </p>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <Globe className="mb-3 text-purple-600" size={24} />
            <p className="text-sm text-slate-500">Countries</p>
            <p className="mt-1 text-3xl font-extrabold">
              {report.countries.filter(
                (item) => item.name !== "Unknown"
              ).length}
            </p>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <Smartphone className="mb-3 text-orange-600" size={24} />
            <p className="text-sm text-slate-500">Mobile Views</p>
            <p className="mt-1 text-3xl font-extrabold">
              {report.devices
                .filter((item) => item.name === "Mobile")
                .reduce((sum, item) => sum + item.count, 0)
                .toLocaleString()}
            </p>
          </div>
        </section>

        <section className="mb-7 rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="mb-5 text-lg font-bold">Daily Page Views</h2>

          {report.daily.length === 0 ? (
            <p className="text-sm text-slate-400">No daily data available.</p>
          ) : (
            <div className="flex h-48 items-end gap-2 overflow-x-auto">
              {report.daily.map((day) => (
                <div
                  key={day.date}
                  className="flex h-full min-w-9 flex-1 flex-col items-center justify-end"
                >
                  <span className="mb-2 text-xs font-bold">
                    {day.views}
                  </span>

                  <div className="flex h-32 w-full items-end">
                    <div
                      className="w-full rounded-t-lg bg-blue-500"
                      style={{
                        height: `${
                          day.views
                            ? Math.max(
                                (day.views / maxViews) * 100,
                                4
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>

                  <span className="mt-3 text-xs text-slate-400">
                    {new Date(`${day.date}T12:00:00`).toLocaleDateString(
                      "en",
                      { month: "short", day: "numeric" }
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mb-7 grid gap-5 lg:grid-cols-2">
          <Breakdown title="Traffic Sources" items={report.sources} />
          <Breakdown title="Visitor Countries" items={report.countries} />
          <Breakdown title="Devices" items={report.devices} />
        </section>

        <footer className="rounded-xl border bg-white p-4 text-center text-xs text-slate-500">
          Private shared report. Anyone with this link may view the report
          until the owner revokes it or the link expires.
        </footer>

      </div>
    </main>
  );
}