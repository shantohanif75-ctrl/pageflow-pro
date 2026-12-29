"use client";

import { useState } from "react";
import {
  LayoutDashboard,
  FileText,
  BarChart3,
  Users,
  Plus,
  Search,
  Globe,
  MousePointerClick,
  Eye,
  TrendingUp,
  MoreHorizontal,
  Menu,
  X,
  ExternalLink,
} from "lucide-react";

const initialPages = [
  {
    id: 1,
    name: "My First Landing Page",
    slug: "my-first-page",
    status: "Draft",
    visitors: 0,
    updated: "Just now",
  },
  {
    id: 2,
    name: "Summer Campaign",
    slug: "summer-campaign",
    status: "Published",
    visitors: 1248,
    updated: "2 days ago",
  },
  {
    id: 3,
    name: "Special Offer",
    slug: "special-offer",
    status: "Published",
    visitors: 856,
    updated: "5 days ago",
  },
];

export default function Dashboard() {
  const [activeMenu, setActiveMenu] = useState("Dashboard");
  const [search, setSearch] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [pages, setPages] = useState(initialPages);

  function createPage() {
    const id = Date.now();

    setPages((old) => [
      {
        id,
        name: "Untitled Landing Page",
        slug: `page-${id}`,
        status: "Draft",
        visitors: 0,
        updated: "Just now",
      },
      ...old,
    ]);

    setActiveMenu("Landing Pages");
  }

  const filteredPages = pages.filter((page) =>
    page.name.toLowerCase().includes(search.toLowerCase())
  );

  const navigation = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Landing Pages", icon: FileText },
    { name: "Analytics", icon: BarChart3 },
  ];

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
                  className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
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

          <div className="mt-10 rounded-2xl bg-blue-50 p-4">
            <Globe className="mb-3 text-blue-600" size={23} />
            <h3 className="text-sm font-bold">Publish your pages</h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Create and publish landing pages with your own unique URLs.
            </p>
            <button
              onClick={createPage}
              className="mt-4 w-full rounded-lg bg-blue-600 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              Create a page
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

            <div className="flex items-center gap-3">
              <span className="hidden text-xs text-slate-400 sm:block">
                Free Workspace
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-600">
                P
              </div>
            </div>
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

              <button
                onClick={createPage}
                className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
              >
                <Plus size={18} />
                Create New Page
              </button>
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
                  value: pages.filter((p) => p.status === "Published").length,
                  icon: Globe,
                },
                {
                  title: "Total Visitors",
                  value: pages.reduce((sum, p) => sum + p.visitors, 0).toLocaleString(),
                  icon: Eye,
                },
                {
                  title: "Total Clicks",
                  value: "0",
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
                      <p className="text-sm text-slate-500">{stat.title}</p>
                      <div className="rounded-xl bg-blue-50 p-2 text-blue-600">
                        <Icon size={19} />
                      </div>
                    </div>
                    <h3 className="text-2xl font-extrabold">{stat.value}</h3>
                    <p className="mt-2 text-xs text-slate-400">
                      Workspace overview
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
                      Visitor analytics will appear here.
                    </p>
                  </div>
                  <TrendingUp className="text-blue-600" size={22} />
                </div>

                <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50">
                  <BarChart3 size={35} className="text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-500">
                    No analytics data yet
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Publish a page to start tracking visitors.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h3 className="font-bold">Traffic Sources</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Where your visitors come from.
                </p>

                <div className="mt-8 space-y-5">
                  {["Facebook", "Instagram", "Google", "Direct"].map(
                    (source) => (
                      <div key={source}>
                        <div className="mb-2 flex justify-between text-sm">
                          <span className="text-slate-600">{source}</span>
                          <span className="font-semibold text-slate-400">
                            0%
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100" />
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white">

              <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-bold">Your Landing Pages</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Manage your landing page projects.
                  </p>
                </div>

                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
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
                      <tr
                        key={page.id}
                        className="border-t border-slate-100"
                      >
                        <td className="px-5 py-4">
                          <p className="font-bold">{page.name}</p>
                          <p className="mt-1 text-xs text-slate-400">
                            /{page.slug}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${
                              page.status === "Published"
                                ? "bg-green-50 text-green-600"
                                : "bg-amber-50 text-amber-600"
                            }`}
                          >
                            {page.status}
                          </span>
                        </td>

                        <td className="px-5 py-4 font-semibold">
                          {page.visitors.toLocaleString()}
                        </td>

                        <td className="px-5 py-4 text-slate-500">
                          {page.updated}
                        </td>

                        <td className="px-5 py-4">
                          <button
                            onClick={() => setActiveMenu("Landing Pages")}
                            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                            aria-label="Manage page"
                          >
                            <MoreHorizontal size={20} />
                          </button>
                        </td>
                      </tr>
                    ))}

                    {filteredPages.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-10 text-center text-slate-400"
                        >
                          No pages found.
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