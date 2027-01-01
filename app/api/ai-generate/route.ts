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

function enforceOfferCtaLinks(
  html: string,
  offerUrl: string
): string {
  const escapedUrl = offerUrl
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;");

  return html.replace(
    /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi,
    (full, rawAttributes: string, innerHtml: string) => {
      const visibleText = innerHtml
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      const searchable = (
        rawAttributes + " " + visibleText
      ).toLowerCase();

      const isCta =
        /enter|sweepstakes|get started|claim|join now|apply now|submit|continue|participate|redeem|sign up|signup|win now|start now|claim now|learn more|check eligibility/i.test(
          searchable
        );

      if (!isCta) return full;

      let attributes = rawAttributes;

      attributes = attributes.replace(
        /\bhref\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i,
        ""
      );

      attributes = attributes.replace(
        /\btarget\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i,
        ""
      );

      attributes = attributes.replace(
        /\brel\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i,
        ""
      );

      attributes +=
        ' href="' +
        escapedUrl +
        '" target="_top" rel="noopener noreferrer"';

      return "<a" + attributes + ">" + innerHtml + "</a>";
    }
  );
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

    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL;

    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const accountId =
      process.env.CLOUDFLARE_ACCOUNT_ID;

    const apiToken =
      process.env.CLOUDFLARE_API_TOKEN;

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

    const supabase = createClient(
      supabaseUrl,
      supabaseKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
        global: {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      }
    );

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

    // SECURITY: Only verified and approved users may use AI.
    if (!user.email_confirmed_at) {
      return NextResponse.json(
        { error: "Please verify your email first." },
        { status: 403 }
      );
    }

    const { data: access, error: accessError } = await supabase
      .from("user_access")
      .select("approval_status, email_verified_at")
      .eq("user_id", user.id)
      .maybeSingle();

    if (accessError) {
      console.error("User access check failed:", accessError);

      return NextResponse.json(
        { error: "Could not verify account access." },
        { status: 500 }
      );
    }

    if (
      !access ||
      access.approval_status !== "approved" ||
      !access.email_verified_at
    ) {
      return NextResponse.json(
        {
          error:
            access?.approval_status === "rejected"
              ? "Your account access has been rejected."
              : "Your account is waiting for admin approval.",
        },
        { status: 403 }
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

    // Reserve daily AI generation quota only after approval check.
    const {
      data: quota,
      error: quotaError,
    } = await supabase.rpc("reserve_ai_generation");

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

Generate a complete, production-ready HTML landing page.

MANDATORY OUTPUT:
- Output only raw HTML source code.
- First line must be <!DOCTYPE html>.
- Include html, head, title, meta viewport and body.
- Include all CSS inside a style tag.
- Use vanilla JavaScript only when necessary.
- Never use Markdown code fences.
- Never explain your answer.
- Do not write text outside the HTML document.

DESIGN:
- Mobile-first responsive design.
- Premium professional design.
- Attractive typography and clear spacing.
- Strong headline and readable offer information.
- Clear and attractive CTA buttons.
- Include eligibility and important offer terms.
- Explain the participation steps clearly.

CRITICAL CTA LINK RULES:
- Every CTA must be an HTML anchor element.
- Style anchor elements to look like attractive buttons.
- Every CTA must use the exact supplied offer URL.
- Use target="_top" on every CTA anchor.
- Never use href="#".
- Never use placeholder URLs.
- Never use empty href values.
- Never use JavaScript-only CTA navigation.
- Do not use button elements as substitutes for CTA links.
- All CTA buttons must lead to the supplied offer URL.

ACCURACY:
- Never promise a guaranteed prize or reward.
- Never invent deadlines or testimonials.
- Never claim the visitor has won.
- Never add false urgency or misleading claims.
- Preserve all supplied eligibility rules.
- Clearly explain important terms and conditions.

Return one complete HTML document.
`;

    const userPrompt = `
Build a complete landing page using this information.

OFFER DETAILS:
${offerDetails}

EXACT OFFER DESTINATION URL:
${offerUrl}

IMPORTANT:
Use this exact URL for every CTA.
Do not modify the URL.
Do not shorten it.
Do not replace it with another link.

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
          {
            role: "system",
            content: systemPrompt,
          },
          {
            role: "user",
            content: userPrompt,
          },
        ],
        max_completion_tokens: 6000,
        stream: false,
        response_format: {
          type: "text",
        },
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
          error:
            "Cloudflare AI request failed. Please try again later.",
          usage: quota,
        },
        { status: 502 }
      );
    }

    const message = aiData.choices?.[0]?.message;
    const rawContent = extractText(message?.content);
    const normalizedHtml = normalizeHtml(rawContent);

    const html = normalizedHtml
      ? enforceOfferCtaLinks(normalizedHtml, offerUrl)
      : "";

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