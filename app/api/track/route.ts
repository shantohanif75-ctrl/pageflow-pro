import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey)
    : null;

// Public tracking API: conversion is intentionally excluded.
const allowedEvents = ["page_view", "click"];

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
      typeof body.source === "string"
        ? body.source.slice(0, 100)
        : "Direct";

    const device =
      typeof body.device === "string"
        ? body.device.slice(0, 30)
        : "Unknown";

    const referrer =
      typeof body.referrer === "string"
        ? body.referrer.slice(0, 1000)
        : null;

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