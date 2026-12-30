import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey)
    : null;

const allowedEvents = ["page_view", "click"];

function safeText(value: unknown, maxLength: number) {
  return typeof value === "string"
    ? value.trim().slice(0, maxLength) || null
    : null;
}

export async function POST(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json(
        { error: "Analytics service is not configured." },
        { status: 500 }
      );
    }

    const body = await request.json();

    const pageId =
      typeof body.pageId === "string" ? body.pageId : "";

    const eventType =
      typeof body.eventType === "string" ? body.eventType : "";

    const source =
      safeText(body.source, 100) || "Direct";

    const device =
      safeText(body.device, 30) || "Unknown";

    const referrer =
      safeText(body.referrer, 1000);

    const utmMedium = safeText(body.utm_medium, 100);
    const utmCampaign = safeText(body.utm_campaign, 200);
    const utmId = safeText(body.utm_id, 100);
    const utmContent = safeText(body.utm_content, 200);
    const utmTerm = safeText(body.utm_term, 200);

    if (!pageId || !allowedEvents.includes(eventType)) {
      return NextResponse.json(
        { error: "Invalid analytics event." },
        { status: 400 }
      );
    }

    const { data: page, error: pageError } = await supabase
      .from("landing_pages")
      .select("id")
      .eq("id", pageId)
      .eq("status", "published")
      .maybeSingle();

    if (pageError || !page) {
      return NextResponse.json(
        { error: "Published page not found." },
        { status: 404 }
      );
    }

    const country =
      request.headers.get("x-vercel-ip-country") ||
      request.headers.get("cf-ipcountry") ||
      null;

    const { error: insertError } = await supabase
      .from("analytics_events")
      .insert({
        page_id: pageId,
        event_type: eventType,
        source,
        device,
        country,
        referrer,
        utm_medium: utmMedium,
        utm_campaign: utmCampaign,
        utm_id: utmId,
        utm_content: utmContent,
        utm_term: utmTerm,
      });

    if (insertError) {
      console.error("Analytics insert failed:", insertError.message);

      return NextResponse.json(
        { error: "Unable to save analytics event." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Tracking API error:", error);

    return NextResponse.json(
      { error: "Invalid tracking request." },
      { status: 400 }
    );
  }
}