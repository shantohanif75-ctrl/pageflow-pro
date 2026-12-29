export type LandingPage = {
  id: string;
  name: string;
  slug: string;
  code: string;
  status: "draft" | "published";
  createdAt: string;
  updatedAt: string;
};

const STORAGE_KEY = "pageflow-pro-pages";

function isBrowser() {
  return typeof window !== "undefined";
}

function createSlug(name: string) {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || `landing-page-${Date.now()}`;
}

export function getPages(): LandingPage[] {
  if (!isBrowser()) return [];

  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];

    const pages = JSON.parse(data);

    if (!Array.isArray(pages)) return [];

    return pages;
  } catch {
    return [];
  }
}

export function getPage(id: string): LandingPage | undefined {
  return getPages().find((page) => page.id === id);
}

export function savePage(
  input: Pick<LandingPage, "name" | "code"> & {
    id?: string;
  }
): LandingPage {
  if (!isBrowser()) {
    throw new Error("Browser storage is unavailable.");
  }

  const pages = getPages();
  const now = new Date().toISOString();

  const existing = input.id
    ? pages.find((page) => page.id === input.id)
    : undefined;

  const page: LandingPage = {
    id: existing?.id || input.id || crypto.randomUUID(),
    name: input.name.trim() || "Untitled Landing Page",
    slug: existing?.slug || createSlug(input.name),
    code: input.code,
    status: existing?.status || "draft",
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  const updatedPages = existing
    ? pages.map((item) => item.id === page.id ? page : item)
    : [page, ...pages];

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedPages));

  return page;
}

export function deletePage(id: string) {
  if (!isBrowser()) return;

  const pages = getPages().filter((page) => page.id !== id);

  localStorage.setItem(STORAGE_KEY, JSON.stringify(pages));
}

export function publishPage(id: string): LandingPage | undefined {
  if (!isBrowser()) return;

  const pages = getPages();
  const page = pages.find((item) => item.id === id);

  if (!page) return;

  const updatedPage: LandingPage = {
    ...page,
    status: "published",
    updatedAt: new Date().toISOString(),
  };

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(
      pages.map((item) => item.id === id ? updatedPage : item)
    )
  );

  return updatedPage;
}