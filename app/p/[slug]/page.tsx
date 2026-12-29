import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import PageTracker from "./tracker";

type Props = {
  params: {
    slug: string;
  };
};

export default async function PublishedPage({ params }: Props) {
  const { data: page, error } = await supabase
    .from("landing_pages")
    .select("id, name, code, slug, status")
    .eq("slug", params.slug)
    .eq("status", "published")
    .maybeSingle();

  if (error || !page) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-white">
      <PageTracker
        pageId={page.id}
        pageName={page.name}
        pageCode={page.code}
      />
    </main>
  );
}