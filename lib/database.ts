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

  const { data, error } = await supabase
    .from("landing_pages")
    .insert({
      user_id: input.userId,
      name,
      slug: createSlug(name),
      code: input.code,
      status: "draft",
    })
    .select()
    .single();

  if (error) throw error;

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