"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  BarChart3,
  Plus,
  Search,
  Globe,
  MousePointerClick,
  Eye,
  TrendingUp,
  Menu,
  X,
  Code2,
  Pencil,
  LogOut,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  getDatabasePages,
  type DatabaseLandingPage,
} from "@/lib/database";
import ApprovedAccessGuard from "./components/approved-access-guard";

type AnalyticsEvent = {
  page_id: string;
  event_type: string;
  source: string | null;
  device: string | null;
  country: string | null;
  created_at: string;
};

type CountMap = Record<string, number>;

function addCount(map: CountMap, key: string) {
  map[key] = (map[key] || 0) + 1;
}

function getDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatNumber(value: number) {
  return value.toLocaleString();
}

function getTopItems(map: CountMap, limit = 8) {
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

export default function Dashboard() {
  const router = useRouter();

  const [activeMenu, setActiveMenu] = useState("Dashboard");
  const [search, setSearch] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);

  const [pages, setPages] = useState<DatabaseLandingPage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");

  const [events, setEvents] = useState<AnalyticsEvent[]>([]);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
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

        // Verify email and admin approval before loading dashboard data.
        const { data: access, error: accessError } = await supabase
          .from("user_access")
          .select("approval_status, email_verified_at")
          .eq("user_id", session.user.id)
          .maybeSingle();

        if (accessError) throw accessError;

        if (
          !session.user.email_confirmed_at ||
          !access ||
          access.approval_status !== "approved" ||
          !access.email_verified_at
        ) {
          await supabase.auth.signOut();
          router.replace("/login");
          return;
        }

        if (!active) return;

        setEmail(session.user.email || "");

        const userPages = await getDatabasePages(session.user.id);

        if (!active) return;

        setPages(userPages);

        const pageIds = userPages.map((page) => page.id);
        const allEvents: AnalyticsEvent[] = [];

        if (pageIds.length > 0) {
          let offset = 0;
          const batchSize = 1000;

          while (true) {
            const { data, error: analyticsError } = await supabase
              .from("analytics_events")
              .select(
                "page_id, event_type, source, device, country, created_at"
              )
              .in("page_id", pageIds)
              .order("created_at", { ascending: true })
              .range(offset, offset + batchSize - 1);

            if (analyticsError) throw analyticsError;

            const batch = (data || []) as AnalyticsEvent[];
            allEvents.push(...batch);

            if (batch.length < batchSize) break;

            offset += batchSize;
          }
        }

        if (!active) return;

        setEvents(allEvents);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load your dashboard."
          );
        }
      } finally {
        if (active) {
          setLoaded(true);
          setRefreshing(false);
        }
      }
    }

    loadDashboard();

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

  async function handleLogout() {
    const { error: logoutError } = await supabase.auth.signOut();

    if (logoutError) {
      setError(logoutError.message);
      return;
    }

    router.replace("/login");
  }

  function refreshDashboard() {
    setRefreshing(true);
    window.location.reload();
  }

  const publishedCount = pages.filter(
    (page) => page.status === "published"
  ).length;

  const pageViews = events.filter(
    (event) => event.event_type === "page_view"
  );

  const clickEvents = events.filter(
    (event) => event.event_type === "click"
  );

  const totalViews = pageViews.length;
  const totalClicks = clickEvents.length;

  const pageViewCounts: CountMap = {};
  const sourceCounts: CountMap = {};
  const deviceCounts: CountMap = {};
  const countryCounts: CountMap = {};

  for (const event of pageViews) {
    addCount(pageViewCounts, event.page_id);
    addCount(sourceCounts, event.source || "Unknown");
    addCount(deviceCounts, event.device || "Unknown");
    addCount(countryCounts, event.country || "Unknown");
  }

  const today = new Date();

  const dailyData = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));

    const key = getDateKey(date);

    return {
      key,
      label: date.toLocaleDateString("en", {
        weekday: "short",
      }),
      count: 0,
    };
  });

  const dailyMap: Record<string, number> = {};

  for (const event of pageViews) {
    const key = getDateKey(new Date(event.created_at));
    addCount(dailyMap, key);
  }

  for (const day of dailyData) {
    day.count = dailyMap[day.key] || 0;
  }

  const maximumDailyViews = Math.max(
    ...dailyData.map((day) => day.count),
    1
  );

  const topSources = getTopItems(sourceCounts);
  const topDevices = getTopItems(deviceCounts);
  const topCountries = getTopItems(countryCounts);

  const filteredPages = pages.filter((page) =>
    page.name.toLowerCase().includes(search.toLowerCase())
  );

  const navigation = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Landing Pages", icon: FileText },
    { name: "Analytics", icon: BarChart3 },
  ];

  function formatDate(value: string) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Unknown";

    return date.toLocaleDateString();
  }

  function renderPageTable() {
    return (
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-bold">Your Landing Pages</h3>
            <p className="mt-1 text-xs text-slate-400">
              Manage your saved landing pages.
            </p>
          </div>

          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search pages..."
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 sm:w-64"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-4">Page Name</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Page Views</th>
                <th className="px-5 py-4">Last Updated</th>
                <th className="px-5 py-4">Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredPages.map((page) => (
                <tr key={page.id} className="border-t border-slate-100">
                  <td className="px-5 py-4">
                    <p className="font-bold">{page.name}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      /{page.slug}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        page.status === "published"
                          ? "bg-green-50 text-green-600"
                          : "bg-amber-50 text-amber-600"
                      }`}
                    >
                      {page.status === "published"
                        ? "Published"
                        : "Draft"}
                    </span>
                  </td>

                  <td className="px-5 py-4 font-semibold">
                    {formatNumber(pageViewCounts[page.id] || 0)}
                  </td>

                  <td className="px-5 py-4 text-slate-500">
                    {formatDate(page.updated_at)}
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/analytics/${encodeURIComponent(page.id)}`}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-blue-600 hover:bg-blue-100"
                      >
                        <BarChart3 size={16} />
                        Analytics
                      </Link>

                      <Link
                        href={`/editor?id=${encodeURIComponent(page.id)}`}
                        className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-100"
                      >
                        <Pencil size={16} />
                        Edit
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredPages.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 text-center text-slate-400"
                  >
                    {search
                      ? "No matching pages found."
                      : "No pages saved yet. Create your first landing page."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  function renderDailyChart() {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h3 className="font-bold">Daily Traffic</h3>
            <p className="mt-1 text-xs text-slate-400">
              Page views over the last 7 days.
            </p>
          </div>
          <TrendingUp className="text-blue-600" size={22} />
        </div>

        <div className="flex h-48 items-end gap-2 sm:gap-4">
          {dailyData.map((day) => (
            <div
              key={day.key}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
            >
              <span className="mb-2 text-xs font-semibold text-slate-500">
                {formatNumber(day.count)}
              </span>

              <div className="flex h-32 w-full items-end">
                <div
                  className="w-full rounded-t-lg bg-blue-500"
                  style={{
                    height: `${Math.max(
                      (day.count / maximumDailyViews) * 100,
                      day.count > 0 ? 4 : 0
                    )}%`,
                  }}
                />
              </div>

              <span className="mt-3 text-xs text-slate-400">
                {day.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  function renderBreakdown(
    title: string,
    description: string,
    items: [string, number][],
    total: number
  ) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="font-bold">{title}</h3>
        <p className="mt-1 text-xs text-slate-400">{description}</p>

        <div className="mt-6 space-y-5">
          {items.length > 0 ? (
            items.map(([name, count]) => {
              const percentage =
                total > 0 ? (count / total) * 100 : 0;

              return (
                <div key={name}>
                  <div className="mb-2 flex justify-between gap-3 text-sm">
                    <span className="truncate text-slate-600">
                      {name}
                    </span>
                    <span className="shrink-0 font-semibold text-slate-700">
                      {formatNumber(count)} ({percentage.toFixed(1)}%)
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <p className="py-8 text-center text-sm text-slate-400">
              No data recorded yet.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-700 border-t-blue-500" />
          <p className="text-sm text-slate-400">
            Loading PageFlow Pro...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <ApprovedAccessGuard />

      <div className="flex min-h-screen">
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-slate-200 bg-white p-5 transition-transform lg:static lg:translate-x-0 ${
            mobileMenu ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="mb-10 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-extrabold text-blue-600">
                PageFlow<span className="text-slate-900"> Pro</span>
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                Landing Page Platform
              </p>
            </div>

            <button
              className="lg:hidden"
              onClick={() => setMobileMenu(false)}
              aria-label="Close menu"
            >
              <X size={22} />
            </button>
          </div>

          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
            Workspace
          </p>

          <nav className="space-y-2">
            {navigation.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.name}
                  onClick={() => {
                    setActiveMenu(item.name);
                    setMobileMenu(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${
                    activeMenu === item.name
                      ? "bg-blue-50 text-blue-600"
                      : "text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  <Icon size={19} />
                  {item.name}
                </button>
              );
            })}
          </nav>

          <Link
            href="/ai-studio"
            onClick={() => setMobileMenu(false)}
            className="mt-3 flex w-full items-center gap-3 rounded-xl bg-purple-50 px-4 py-3 text-sm font-bold text-purple-700 hover:bg-purple-100"
          >
            <Sparkles size={19} />
            AI Studio
          </Link>

          <div className="mt-8 rounded-2xl bg-blue-50 p-4">
            <Code2 className="mb-3 text-blue-600" size={23} />
            <h3 className="text-sm font-bold">
              Create a landing page
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Paste your complete HTML, CSS and JavaScript code.
            </p>

            <Link
              href="/editor"
              className="mt-4 block rounded-lg bg-blue-600 py-2 text-center text-xs font-bold text-white hover:bg-blue-700"
            >
              Open Code Editor
            </Link>
          </div>

          <div className="mt-8 border-t border-slate-100 pt-5">
            <p className="mb-3 break-all text-xs text-slate-400">
              {email}
            </p>

            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-red-500 hover:bg-red-50"
            >
              <LogOut size={18} />
              Logout
            </button>
          </div>
        </aside>

        {mobileMenu && (
          <div
            onClick={() => setMobileMenu(false)}
            className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          />
        )}

        <main className="min-w-0 flex-1">
          <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-8">
            <div className="flex items-center gap-3">
              <button
                className="lg:hidden"
                onClick={() => setMobileMenu(true)}
                aria-label="Open menu"
              >
                <Menu size={23} />
              </button>

              <h2 className="text-lg font-bold">{activeMenu}</h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={refreshDashboard}
                disabled={refreshing}
                aria-label="Refresh dashboard"
                className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
              >
                <RefreshCw
                  size={17}
                  className={refreshing ? "animate-spin" : ""}
                />
              </button>

              <span className="rounded-full bg-blue-50 px-3 py-2 text-xs font-bold text-blue-600">
                Free Workspace
              </span>
            </div>
          </header>

          <div className="p-4 sm:p-8">
            {error && (
              <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
                {error}
              </div>
            )}

            {activeMenu === "Dashboard" && (
              <>
                <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-2xl font-extrabold">
                      Welcome to PageFlow Pro
                    </h2>
                    <p className="mt-2 text-sm text-slate-500">
                      Manage your landing pages and track their performance.
                    </p>
                  </div>

                  <Link
                    href="/editor"
                    className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white"
                  >
                    <Plus size={18} />
                    Create New Page
                  </Link>
                </div>

                <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    {
                      title: "Total Pages",
                      value: pages.length,
                      icon: FileText,
                    },
                    {
                      title: "Published Pages",
                      value: publishedCount,
                      icon: Globe,
                    },
                    {
                      title: "Page Views",
                      value: totalViews,
                      icon: Eye,
                    },
                    {
                      title: "Total Clicks",
                      value: totalClicks,
                      icon: MousePointerClick,
                    },
                  ].map((stat) => {
                    const Icon = stat.icon;

                    return (
                      <div
                        key={stat.title}
                        className="rounded-2xl border border-slate-200 bg-white p-5"
                      >
                        <div className="mb-4 flex items-center justify-between">
                          <p className="text-sm text-slate-500">
                            {stat.title}
                          </p>
                          <div className="rounded-xl bg-blue-50 p-2 text-blue-600">
                            <Icon size={19} />
                          </div>
                        </div>

                        <h3 className="text-2xl font-extrabold">
                          {formatNumber(stat.value)}
                        </h3>

                        <p className="mt-2 text-xs text-slate-400">
                          {stat.title === "Page Views"
                            ? "Recorded page view events"
                            : stat.title === "Total Clicks"
                            ? "Recorded click events"
                            : "Your workspace pages"}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="mb-8">
                  {renderDailyChart()}
                </div>

                <div className="mb-8 grid grid-cols-1 gap-5 xl:grid-cols-2">
                  {renderBreakdown(
                    "Traffic Sources",
                    "Where your recorded page views came from.",
                    topSources,
                    totalViews
                  )}

                  {renderBreakdown(
                    "Device Analytics",
                    "Devices used by your page visitors.",
                    topDevices,
                    totalViews
                  )}
                </div>

                {renderPageTable()}
              </>
            )}

            {activeMenu === "Landing Pages" && (
              <>
                <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-2xl font-extrabold">
                      Landing Pages
                    </h2>
                    <p className="mt-2 text-sm text-slate-500">
                      Create, edit and manage your landing pages.
                    </p>
                  </div>

                  <Link
                    href="/editor"
                    className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white"
                  >
                    <Plus size={18} />
                    Create New Page
                  </Link>
                </div>

                {renderPageTable()}
              </>
            )}

            {activeMenu === "Analytics" && (
              <>
                <div className="mb-6">
                  <h2 className="text-2xl font-extrabold">
                    Analytics Overview
                  </h2>
                  <p className="mt-2 text-sm text-slate-500">
                    Reports based on recorded landing page events.
                  </p>
                </div>

                <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="mb-3 flex items-center gap-2 text-slate-500">
                      <Eye size={19} />
                      <span className="text-sm">Page Views</span>
                    </div>
                    <p className="text-3xl font-extrabold">
                      {formatNumber(totalViews)}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="mb-3 flex items-center gap-2 text-slate-500">
                      <MousePointerClick size={19} />
                      <span className="text-sm">Clicks</span>
                    </div>
                    <p className="text-3xl font-extrabold">
                      {formatNumber(totalClicks)}
                    </p>
                  </div>
                </div>

                <div className="mb-6">
                  {renderDailyChart()}
                </div>

                <div className="mb-6 grid grid-cols-1 gap-5 xl:grid-cols-3">
                  {renderBreakdown(
                    "Traffic Sources",
                    "Recorded page view sources.",
                    topSources,
                    totalViews
                  )}

                  {renderBreakdown(
                    "Devices",
                    "Visitor device categories.",
                    topDevices,
                    totalViews
                  )}

                  {renderBreakdown(
                    "Countries",
                    "Country codes supplied by hosting headers.",
                    topCountries,
                    totalViews
                  )}
                </div>

                <div className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
                  <h3 className="font-bold text-slate-800">
                    Conversion Tracking
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Conversion reporting is not enabled yet. A secure
                    server-side postback integration is required before
                    conversion totals can be displayed reliably.
                  </p>
                </div>

                <div className="mt-6">
                  {renderPageTable()}
                </div>
              </>
            )}

            <p className="mt-8 text-center text-xs text-slate-400">
              © 2026 PageFlow Pro. All rights reserved.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}