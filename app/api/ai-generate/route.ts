import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const MODEL = "@cf/google/gemma-4-26b-a4b-it";

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const accessToken = authHeader?.replace(/^Bearer\s+/i, "");

    if (!accessToken) {
      return NextResponse.json(
        { error: "Please login first." },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: "Supabase configuration is missing." },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      return NextResponse.json(
        { error: "Invalid login session." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const offerUrl = String(body.offerUrl || "").trim();
    const offerDetails = String(body.offerDetails || "").trim();
    const pageStyle = String(body.pageStyle || "Modern and professional").trim();

    if (!offerUrl || !offerDetails) {
      return NextResponse.json(
        { error: "Offer URL and offer details are required." },
        { status: 400 }
      );
    }

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(offerUrl);
    } catch {
      return NextResponse.json(
        { error: "Please enter a valid offer URL." },
        { status: 400 }
      );
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      return NextResponse.json(
        { error: "Only HTTP and HTTPS URLs are allowed." },
        { status: 400 }
      );
    }

    // Reserve one daily generation credit.
    const { data: quota, error: quotaError } =
      await supabase.rpc("reserve_ai_generation");

    if (quotaError) {
      return NextResponse.json(
        { error: "Could not check your AI usage limit." },
        { status: 500 }
      );
    }

    if (!quota?.allowed) {
      return NextResponse.json(
        {
          error: "Daily AI generation limit reached.",
          usage: quota,
        },
        { status: 429 }
      );
    }

    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    if (!accountId || !apiToken) {
      return NextResponse.json(
        {
          error: "Cloudflare AI configuration is missing.",
          usage: quota,
        },
        { status: 500 }
      );
    }

    const endpoint =
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL}`;

    const systemPrompt = `
You are an expert direct-response landing page designer.

Create a complete, professional, responsive landing page using HTML,
CSS and vanilla JavaScript.

Requirements:
- Return ONLY complete HTML code.
- Include all CSS inside a style tag.
- Do not use React, Next.js or external build tools.
- Design mobile-first and responsive.
- Use attractive colors, typography, spacing and clear sections.
- Include a strong headline, offer explanation, benefits and CTA.
- The main CTA must link to the exact offer URL supplied by the user.
- Make the CTA visible and easy to tap on mobile.
- Do not invent guarantees, prizes, discounts, deadlines or claims.
- Use only information supplied in the offer details.
- Do not include fake testimonials or fake reviews.
- Do not claim that a visitor has won anything.
- Make the design suitable for legitimate advertising.
- Escape special characters correctly.
- Return a complete HTML document starting with <!DOCTYPE html>.
`;

    const userPrompt = `
Create a landing page.

OFFER DETAILS:
${offerDetails}

EXACT CTA DESTINATION:
${offerUrl}

DESIGN STYLE:
${pageStyle}
`;

    const aiResponse = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          {
            role: "system",
            content: systemPrompt,
          },
          {
            role: "user",
            content: userPrompt,
          },
        ],
        max_tokens: 6000,
      }),
      signal: AbortSignal.timeout(120000),
    });

    const aiData = await aiResponse.json();

    if (!aiResponse.ok || !aiData.success) {
      console.error("Cloudflare AI error:", aiData);

      return NextResponse.json(
        {
          error: "AI generation failed. Please try again later.",
          usage: quota,
        },
        { status: 502 }
      );
    }

    let html = aiData.result?.response || "";

    html = String(html)
      .replace(/^```(?:html)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    if (!html.toLowerCase().includes("<html")) {
      return NextResponse.json(
        {
          error: "AI returned an invalid landing page. Please try again.",
          usage: quota,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      html,
      usage: quota,
    });
  } catch (error) {
    console.error("AI generation error:", error);

    return NextResponse.json(
      {
        error: "Something went wrong. Please try again.",
      },
      { status: 500 }
    );
  }
}