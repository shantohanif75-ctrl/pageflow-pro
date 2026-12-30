import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const MODEL = "@cf/google/gemma-4-26b-a4b-it";

function extractText(content: any): string {
  if (typeof content === "string") return content;

  if (Array.isArray(content)) {
    return content
      .filter((part) => part && part.type === "text")
      .map((part) => String(part.text || ""))
      .join("\n");
  }

  return "";
}

function normalizeHtml(raw: string): string {
  let html = raw.trim();

  html = html
    .replace(/```html/gi, "")
    .replace(/```/g, "")
    .trim();

  const lower = html.toLowerCase();
  const doctypeIndex = lower.indexOf("<!doctype html");
  const htmlIndex = lower.indexOf("<html");

  if (doctypeIndex >= 0) {
    html = html.slice(doctypeIndex);
  } else if (htmlIndex >= 0) {
    html = "<!DOCTYPE html>\n" + html.slice(htmlIndex);
  } else {
    return "";
  }

  if (!/<\/html\s*>/i.test(html)) {
    html += "\n</body>\n</html>";
  }

  if (!/<\/body\s*>/i.test(html)) {
    html = html.replace(/<\/html\s*>/i, "</body>\n</html>");
  }

  return html.trim();
}

export async function POST(request: NextRequest) {
  try {
    const accessToken = request.headers
      .get("authorization")
      ?.replace(/^Bearer\s+/i, "");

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
        { error: "Offer details are too long." },
        { status: 400 }
      );
    }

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
You are a professional HTML landing page developer.

Your task is to generate a complete HTML landing page.

MANDATORY OUTPUT:
- Output only raw HTML source code.
- The first line must be <!DOCTYPE html>.
- Include html, head, title, meta viewport and body tags.
- Include all CSS inside a style tag.
- Use vanilla JavaScript only if needed.
- Do not use Markdown code fences.
- Do not explain your answer.
- Do not write any text before or after the HTML.

DESIGN:
- Mobile-first responsive layout.
- Premium gold and black visual style when requested.
- Attractive typography and clear spacing.
- Strong headline and readable offer information.
- Clear CTA button with the exact supplied destination URL.
- Include eligibility and important offer terms.
- Clearly explain the steps required to participate.

ACCURACY:
- Never promise a guaranteed prize or reward.
- Never invent deadlines, testimonials or reviews.
- Never claim the visitor has won.
- Do not add false urgency or misleading claims.
- Preserve all supplied eligibility rules and disclaimers.

Return a complete HTML document.
`;

    const userPrompt = `
Build the landing page using the following information.

OFFER DETAILS:
${offerDetails}

EXACT CTA URL:
${offerUrl}

DESIGN STYLE:
${pageStyle}

Generate the complete HTML now.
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
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_completion_tokens: 6000,
        stream: false,
        response_format: { type: "text" },
        chat_template_kwargs: {
          enable_thinking: false,
        },
        temperature: 0.3,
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

    const message = aiData.choices?.[0]?.message;

    const rawContent = extractText(message?.content);

    const html = normalizeHtml(rawContent);

    if (!html || !/<html[\s>]/i.test(html)) {
      console.error("AI response diagnostics:", {
        contentType: typeof message?.content,
        finishReason: aiData.choices?.[0]?.finish_reason,
        contentLength: rawContent.length,
        preview: rawContent.slice(0, 500),
      });

      return NextResponse.json(
        {
          error:
            "AI response format was not recognized. Please contact support with this error.",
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
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}