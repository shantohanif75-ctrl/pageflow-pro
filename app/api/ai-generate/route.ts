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
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: "Supabase configuration is missing." },
        { status: 500 }
      );
    }

    if (!accountId || !apiToken) {
      return NextResponse.json(
        { error: "Cloudflare AI configuration is missing." },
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
    const pageStyle = String(
      body.pageStyle || "Modern and professional"
    ).trim();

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

    if (offerDetails.length > 12000) {
      return NextResponse.json(
        { error: "Offer details are too long. Please shorten them." },
        { status: 400 }
      );
    }

    // Reserve one generation only after configuration and input checks.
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

    const endpoint =
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`;

    const systemPrompt = `
You are an expert landing page designer and frontend developer.

Create a complete, attractive, professional landing page using
HTML, CSS and vanilla JavaScript.

STRICT REQUIREMENTS:
- Return ONLY complete HTML code.
- Start with <!DOCTYPE html>.
- Include all CSS inside a style tag.
- Do not use React, Next.js or build tools.
- Make the page mobile-first and fully responsive.
- Use premium visual design matching the requested style.
- Include a strong headline, offer explanation, benefits,
  eligibility information and a clear CTA.
- The main CTA must use the exact offer URL supplied by the user.
- Make the CTA easy to see and tap on mobile.
- Clearly explain what the visitor must do to qualify.
- Never imply that a prize or reward is guaranteed.
- Never invent deadlines, discounts, prizes or claims.
- Never create fake testimonials or fake reviews.
- Never claim that a visitor has already won.
- Preserve important eligibility rules and disclaimers.
- Do not add misleading urgency or pressure tactics.
- Use semantic HTML and accessible buttons.
- Return the complete document, not an explanation.
`;

    const userPrompt = `
Create a complete landing page using these details.

OFFER DETAILS:
${offerDetails}

EXACT CTA DESTINATION:
${offerUrl}

DESIGN STYLE:
${pageStyle}

Return only the complete HTML document.
`;

    const aiResponse = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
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
        stream: false,
      }),
      signal: AbortSignal.timeout(120000),
    });

    const aiData = await aiResponse.json();

    if (!aiResponse.ok) {
      console.error("Cloudflare AI error:", aiData);

      return NextResponse.json(
        {
          error: "Cloudflare AI request failed. Please try again later.",
          usage: quota,
        },
        { status: 502 }
      );
    }

    // Gemma 4 returns content in choices[0].message.content.
    const rawContent =
      aiData.choices?.[0]?.message?.content ||
      aiData.result?.choices?.[0]?.message?.content ||
      aiData.result?.response ||
      "";

    let html = String(rawContent).trim();

    // Remove Markdown code fences if the model adds them.
    html = html
      .replace(/^```(?:html)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const htmlStart = html.toLowerCase().indexOf("<!doctype html");
    const documentStart = html.toLowerCase().indexOf("<html");

    if (htmlStart > 0) {
      html = html.slice(htmlStart);
    } else if (documentStart > 0) {
      html = html.slice(documentStart);
    }

    const validHtml =
      /<!doctype\s+html/i.test(html) &&
      /<html[\s>]/i.test(html) &&
      /<\/html>/i.test(html);

    if (!validHtml) {
      console.error(
        "Invalid AI HTML response:",
        String(rawContent).slice(0, 1500)
      );

      return NextResponse.json(
        {
          error:
            "AI did not return complete HTML. Please try again with shorter offer details.",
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