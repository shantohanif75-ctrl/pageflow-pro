"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Eye,
  Globe,
  Smartphone,
  CalendarDays,
  RefreshCw,
  AlertTriangle,
  Megaphone,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

type CampaignRow = {
  campaign_name: string;
  campaign_id: string;
  adset_name: string;
  ad_name: string;
  source: string;
  visitors: number;
};

type ReportData = {
  name: string;
  slug: string;
  page_views: number;
  sources: { name: string; count: number }[];
  countries: { name: string; count: number }[];
  devices: { name: string; count: number }[];
  daily: { date: string; views: number }[];
  campaigns: CampaignRow[];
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
                <span className="break-all text-slate-600">{item.name}</span>
                <strong>
                  {item.count.toLocaleString()} (
                  {total ? ((item.count / total) * 100).toFixed(1) : "0.0"}%)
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

  async function loadReport(start = startDate, end = endDate) {
    try {
      setLoading(true);
      setError("");

      const { data, error: rpcError } = await supabase.rpc(
        "get_shared_landing_page_report",
        {
          p_token: token,
          p_start_date: start || null,
          p_end_date: end || null,
        }
      );

      if (rpcError) throw rpcError;

      if (!data) {
        setReport(null);
        setError("This report link is invalid, expired, or has been revoked.");
        return;
      }

      setReport(data as ReportData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load the shared report."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) loadReport("", "");
    // Initial report load for this share token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const maxViews = Math.max(
    ...(report?.daily || []).map((item) => item.views),
    1
  );

  const facebookVisits = (report?.sources || [])
    .filter((item) => item.name.toLowerCase().includes("facebook"))
    .reduce((sum, item) => sum + item.count, 0);

  const instagramVisits = (report?.sources || [])
    .filter((item) => item.name.toLowerCase().includes("instagram"))
    .reduce((sum, item) => sum + item.count, 0);

  // Count all known phone categories as mobile visits.
  const mobileVisits = (report?.devices || [])
    .filter((item) =>
      ["Mobile", "iPhone", "Android Phone"].includes(item.name)
    )
    .reduce((sum, item) => sum + item.count, 0);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="font-semibold text-slate-500">Loading shared report...</p>
      </main>
    );
  }

  if (error || !report) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5">
        <div className="w-full max-w-md rounded-2xl border bg-white p-7 text-center shadow-sm">
          <AlertTriangle className="mx-auto mb-4 text-amber-500" size={38} />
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
            Shared Landing Page Analytics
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
            onClick={() => loadReport(startDate, endDate)}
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
              loadReport("", "");
            }}
            className="mt-3 w-full rounded-xl border px-4 py-3 text-sm font-semibold sm:ml-2 sm:mt-0 sm:w-auto"
          >
            All Time
          </button>
        </section>

        <section className="mb-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <Eye className="mb-3 text-blue-600" size={24} />
            <p className="text-sm text-slate-500">Landing Page Visits</p>
            <p className="mt-1 text-3xl font-extrabold">
              {report.page_views.toLocaleString()}
            </p>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <Globe className="mb-3 text-purple-600" size={24} />
            <p className="text-sm text-slate-500">Countries</p>
            <p className="mt-1 text-3xl font-extrabold">
              {report.countries.filter((item) => item.name !== "Unknown").length}
            </p>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <Smartphone className="mb-3 text-orange-600" size={24} />
            <p className="text-sm text-slate-500">Mobile Visits</p>
            <p className="mt-1 text-3xl font-extrabold">
              {mobileVisits.toLocaleString()}
            </p>
          </div>
        </section>

        <section className="mb-7 rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-2">
            <Megaphone className="text-blue-600" />
            <h2 className="text-lg font-bold">Campaign Landing Page Visitors</h2>
          </div>

          <div className="mb-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-blue-50 p-4">
              <p className="text-sm text-blue-700">Facebook Visits</p>
              <p className="mt-1 text-2xl font-extrabold text-blue-900">
                {facebookVisits.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl bg-purple-50 p-4">
              <p className="text-sm text-purple-700">Instagram Visits</p>
              <p className="mt-1 text-2xl font-extrabold text-purple-900">
                {instagramVisits.toLocaleString()}
              </p>
            </div>
          </div>

          {report.campaigns?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-slate-600">
                    <th className="p-3">Campaign</th>
                    <th className="p-3">Campaign ID</th>
                    <th className="p-3">Ad Set Name</th>
                    <th className="p-3">Ad Name</th>
                    <th className="p-3">Source</th>
                    <th className="p-3 text-right">Visitors</th>
                  </tr>
                </thead>
                <tbody>
                  {report.campaigns.map((campaign, index) => (
                    <tr
                      key={`${campaign.campaign_id}-${campaign.adset_name}-${campaign.ad_name}-${campaign.source}-${index}`}
                      className="border-b last:border-0"
                    >
                      <td className="p-3 font-semibold">
                        {campaign.campaign_name}
                      </td>
                      <td className="p-3 text-slate-600">
                        {campaign.campaign_id}
                      </td>
                      <td className="p-3">{campaign.adset_name}</td>
                      <td className="p-3">{campaign.ad_name}</td>
                      <td className="p-3">{campaign.source}</td>
                      <td className="p-3 text-right font-bold">
                        {campaign.visitors.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed p-6 text-center">
              <p className="font-semibold text-slate-700">
                No campaign visits recorded yet.
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Campaign details will appear when landing page visits arrive
                with the required advertising URL parameters.
              </p>
            </div>
          )}
        </section>

        <section className="mb-7 rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="mb-5 text-lg font-bold">Daily Landing Page Visits</h2>

          {report.daily.length === 0 ? (
            <p className="text-sm text-slate-400">No daily data available.</p>
          ) : (
            <div className="flex h-48 items-end gap-2 overflow-x-auto">
              {report.daily.map((day) => (
                <div
                  key={day.date}
                  className="flex h-full min-w-9 flex-1 flex-col items-center justify-end"
                >
                  <span className="mb-2 text-xs font-bold">{day.views}</span>
                  <div className="flex h-32 w-full items-end">
                    <div
                      className="w-full rounded-t-lg bg-blue-500"
                      style={{
                        height: `${
                          day.views
                            ? Math.max((day.views / maxViews) * 100, 4)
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
          Private shared landing page report. Access ends when the owner revokes
          the link or the link expires.
        </footer>
      </div>
    </main>
  );
}