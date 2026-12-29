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
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  getDatabasePages,
  type DatabaseLandingPage,
} from "@/lib/database";

export default function Dashboard() {
  const router = useRouter();

  const [activeMenu, setActiveMenu] = useState("Dashboard");
  const [search, setSearch] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [pages, setPages] = useState<DatabaseLandingPage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");

  const [totalVisitors, setTotalVisitors] = useState(0);
  const [totalClicks, setTotalClicks] = useState(0);
  const [visitorCounts, setVisitorCounts] = useState<Record<string, number>>({});
  const [sourceCounts, setSourceCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!session) {
          router.replace("/login");
          return;
        }

        if (!active) return;

        setEmail(session.user.email || "");

        const userPages = await getDatabasePages(session.user.id);

        if (!active) return;

        setPages(userPages);

        const pageIds = userPages.map((page) => page.id);

        if (pageIds.length > 0) {
          const { data: events, error: analyticsError } =
            await supabase
              .from("analytics_events")
              .select("page_id, event_type, source")
              .in("page_id", pageIds);

          if (analyticsError) throw analyticsError;

          const counts: Record<string, number> = {};
          const sources: Record<string, number> = {};

          let visitors = 0;
          let clicks = 0;

          for (const event of events || []) {
            if (event.event_type === "page_view") {
              visitors++;

              counts[event.page_id] =
                (counts[event.page_id] || 0) + 1;

              const source = event.source || "Direct";

              sources[source] = (sources[source] || 0) + 1;
            }

            if (event.event_type === "click") {
              clicks++;
            }
          }

          if (!active) return;

          setTotalVisitors(visitors);
          setTotalClicks(clicks);
          setVisitorCounts(counts);
          setSourceCounts(sources);
        } else {
          setTotalVisitors(0);
          setTotalClicks(0);
          setVisitorCounts({});
          setSourceCounts({});
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load your dashboard."
          );
        }
      } finally {
        if (active) setLoaded(true);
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
    const { error } = await supabase.auth.signOut();

    if (error) {
      setError(error.message);
      return;
    }

    router.replace("/login");
  }

  const filteredPages = pages.filter((page) =>
    page.name.toLowerCase().includes(search.toLowerCase())
  );

  const publishedCount = pages.filter(
    (page) => page.status === "published"
  ).length;

  const navigation = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Landing Pages", icon: FileText },
    { name: "Analytics", icon: BarChart3 },
  ];

  const topSources = Object.entries(sourceCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  function formatDate(date: string) {
    const value = new Date(date);

    if (Number.isNaN(value.getTime())) return "Unknown";

    return value.toLocaleDateString();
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
              >
                <Menu size={23} />
              </button>

              <h2 className="text-lg font-bold">{activeMenu}</h2>
            </div>

            <span className="rounded-full bg-blue-50 px-3 py-2 text-xs font-bold text-blue-600">
              Free Workspace
            </span>
          </header>

          <div className="p-4 sm:p-8">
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

            {error && (
              <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
                {error}
              </div>
            )}

            <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { title: "Total Pages", value: pages.length, icon: FileText },
                { title: "Published Pages", value: publishedCount, icon: Globe },
                { title: "Total Visitors", value: totalVisitors, icon: Eye },
                { title: "Total Clicks", value: totalClicks, icon: MousePointerClick },
              ].map((stat) => {
                const Icon = stat.icon;

                return (
                  <div
                    key={stat.title}
                    className="rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <p className="text-sm text-slate-500">{stat.title}</p>
                      <div className="rounded-xl bg-blue-50 p-2 text-blue-600">
                        <Icon size={19} />
                      </div>
                    </div>

                    <h3 className="text-2xl font-extrabold">
                      {stat.value.toLocaleString()}
                    </h3>

                    <p className="mt-2 text-xs text-slate-400">
                      {stat.title === "Total Visitors"
                        ? "Recorded page views"
                        : stat.title === "Total Clicks"
                        ? "Recorded click events"
                        : "Your Supabase workspace pages"}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mb-8 grid grid-cols-1 gap-5 xl:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 xl:col-span-2">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold">Traffic Overview</h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Total recorded page views.
                    </p>
                  </div>

                  <TrendingUp className="text-blue-600" size={22} />
                </div>

                <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50">
                  <BarChart3 size={35} className="text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-500">
                    {totalVisitors.toLocaleString()} visitors recorded
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Daily traffic chart will be added next.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h3 className="font-bold">Traffic Sources</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Actual recorded visitor sources.
                </p>

                <div className="mt-6 space-y-5">
                  {topSources.length > 0 ? (
                    topSources.map(([source, count]) => {
                      const percentage =
                        totalVisitors > 0
                          ? (count / totalVisitors) * 100
                          : 0;

                      return (
                        <div key={source}>
                          <div className="mb-2 flex justify-between gap-3 text-sm">
                            <span className="truncate text-slate-600">
                              {source}
                            </span>
                            <span className="shrink-0 font-semibold text-slate-700">
                              {count.toLocaleString()} ({percentage.toFixed(1)}%)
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
                      No traffic source data yet.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-bold">Your Landing Pages</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Manage your Supabase saved landing pages.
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
                      <th className="px-5 py-4">Visitors</th>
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
                            {page.status === "published" ? "Published" : "Draft"}
                          </span>
                        </td>

                        <td className="px-5 py-4 font-semibold">
                          {(visitorCounts[page.id] || 0).toLocaleString()}
                        </td>

                        <td className="px-5 py-4 text-slate-500">
                          {formatDate(page.updated_at)}
                        </td>

                        <td className="px-5 py-4">
                          <Link
                            href={`/editor?id=${encodeURIComponent(page.id)}`}
                            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-blue-600 hover:bg-blue-50"
                          >
                            <Pencil size={16} />
                            Edit
                          </Link>
                        </td>
                      </tr>
                    ))}

                    {filteredPages.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-slate-400">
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

            <p className="mt-8 text-center text-xs text-slate-400">
              © 2026 PageFlow Pro. All rights reserved.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}