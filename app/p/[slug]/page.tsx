import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Props = {
  params: {
    slug: string;
  };
};

export default async function PublishedPage({ params }: Props) {
  const { data: page, error } = await supabase
    .from("landing_pages")
    .select("name, code, slug, status")
    .eq("slug", params.slug)
    .eq("status", "published")
    .maybeSingle();

  if (error || !page) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-white">
      <iframe
        title={page.name}
        srcDoc={page.code}
        sandbox="allow-scripts"
        className="h-screen w-full border-0"
      />
    </main>
  );
}