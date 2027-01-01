import { supabase } from "@/lib/supabase";

export type DatabaseLandingPage = {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  code: string;
  status: "draft" | "published";
  created_at: string;
  updated_at: string;
};

function createSlug(name: string) {
  const base =
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "landing-page";

  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

function normalizeCustomSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function getDatabasePages(userId: string) {
  const { data, error } = await supabase
    .from("landing_pages")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) throw error;

  return (data || []) as DatabaseLandingPage[];
}

export async function getDatabasePage(id: string) {
  const { data, error } = await supabase
    .from("landing_pages")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;

  return data as DatabaseLandingPage | null;
}

export async function saveDatabasePage(input: {
  id?: string;
  userId: string;
  name: string;
  code: string;
  slug?: string;
}) {
  const name = input.name.trim() || "Untitled Landing Page";

  if (input.id) {
    const { data, error } = await supabase
      .from("landing_pages")
      .update({
        name,
        code: input.code,
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.id)
      .eq("user_id", input.userId)
      .select()
      .single();

    if (error) throw error;

    return data as DatabaseLandingPage;
  }

  const requestedSlug = input.slug?.trim();
  const slug = requestedSlug
    ? normalizeCustomSlug(requestedSlug)
    : createSlug(name);

  if (
    requestedSlug &&
    (!slug || slug.length < 2 || slug.length > 60)
  ) {
    throw new Error(
      "Custom URL must be 2–60 characters and use only letters, numbers, or hyphens."
    );
  }

  const { data, error } = await supabase
    .from("landing_pages")
    .insert({
      user_id: input.userId,
      name,
      slug,
      code: input.code,
      status: "draft",
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error(
        "This URL slug is already taken. Please choose another one."
      );
    }

    throw error;
  }

  return data as DatabaseLandingPage;
}

export async function publishDatabasePage(
  id: string,
  userId: string
) {
  const { data, error } = await supabase
    .from("landing_pages")
    .update({
      status: "published",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();

  if (error) throw error;

  return data as DatabaseLandingPage;
}

export async function deleteDatabasePage(
  id: string,
  userId: string
) {
  const { error } = await supabase
    .from("landing_pages")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  if (error) throw error;
}