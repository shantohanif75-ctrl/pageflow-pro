"use client";

import { useEffect, useRef } from "react";

type Props = {
  pageId: string;
  pageName: string;
  pageCode: string;
};

function detectDevice() {
  const ua = navigator.userAgent;
  const platform = navigator.platform || "";

  const isIPad =
    /iPad/i.test(ua) ||
    (platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (isIPad) return "iPad";

  if (/iPhone|iPod/i.test(ua)) return "iPhone";

  if (/Android/i.test(ua)) {
    return /Mobile/i.test(ua) ? "Android Phone" : "Android Tablet";
  }

  if (/Windows/i.test(ua)) return "Windows PC";

  if (/Macintosh|Mac OS X/i.test(ua)) return "Mac";

  if (/CrOS/i.test(ua)) return "ChromeOS";

  if (/Linux/i.test(ua)) return "Linux PC";

  return "Other";
}

export default function PageTracker({
  pageId,
  pageName,
  pageCode,
}: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const tracked = useRef(false);

  useEffect(() => {
    function getTrackingData() {
      const params = new URLSearchParams(window.location.search);
      const referrer = document.referrer;

      const utmSource = params.get("utm_source") || "";
      const utmMedium = params.get("utm_medium") || "";
      const utmCampaign = params.get("utm_campaign") || "";
      const utmId = params.get("utm_id") || "";
      const utmContent = params.get("utm_content") || "";
      const utmTerm = params.get("utm_term") || "";

      let source = "Direct";

      if (utmSource) {
        const normalized = utmSource.toLowerCase();

        if (["fb", "facebook"].includes(normalized)) {
          source = "Facebook";
        } else if (["ig", "instagram"].includes(normalized)) {
          source = "Instagram";
        } else {
          source = utmSource.slice(0, 100);
        }
      } else if (referrer) {
        try {
          const hostname = new URL(referrer).hostname.toLowerCase();

          if (hostname.includes("facebook") || hostname === "fb.com") {
            source = "Facebook";
          } else if (hostname.includes("instagram")) {
            source = "Instagram";
          } else if (hostname.includes("google")) {
            source = "Google";
          } else if (hostname.includes("tiktok")) {
            source = "TikTok";
          } else if (hostname.includes("youtube")) {
            source = "YouTube";
          } else {
            source = hostname.replace(/^www\./, "") || "Referral";
          }
        } catch {
          source = "Referral";
        }
      } else if (params.has("fbclid")) {
        source = "Facebook";
      } else if (params.has("igshid")) {
        source = "Instagram";
      }

      return {
        source,
        device: detectDevice(),
        referrer: referrer || null,
        utm_medium: utmMedium.slice(0, 100),
        utm_campaign: utmCampaign.slice(0, 200),
        utm_id: utmId.slice(0, 100),
        utm_content: utmContent.slice(0, 200),
        utm_term: utmTerm.slice(0, 200),
      };
    }

    async function sendEvent(eventType: "page_view" | "click") {
      try {
        const response = await fetch("/api/track", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            pageId,
            eventType,
            ...getTrackingData(),
          }),
          keepalive: true,
        });

        if (!response.ok) {
          console.error("Tracking failed:", response.status);
        }
      } catch (error) {
        console.error("Analytics error:", error);
      }
    }

    if (!tracked.current) {
      tracked.current = true;
      sendEvent("page_view");
    }

    function handleMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow) {
        return;
      }

      if (
        event.data?.type === "pageflow_click" &&
        event.data?.pageId === pageId
      ) {
        sendEvent("click");
      }
    }

    window.addEventListener("message", handleMessage);

    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [pageId]);

  const trackingScript = `
<script>
(function () {
  document.addEventListener("click", function (event) {
    var target = event.target;

    if (!(target instanceof Element)) return;

    var clickable = target.closest(
      'a, button, [role="button"], input[type="submit"], input[type="button"]'
    );

    if (!clickable) return;

    window.parent.postMessage({
      type: "pageflow_click",
      pageId: ${JSON.stringify(pageId)}
    }, "*");
  }, true);
})();
</script>
`;

  return (
    <iframe
      ref={iframeRef}
      title={pageName}
      srcDoc={`${pageCode}\n${trackingScript}`}
      sandbox="allow-scripts allow-top-navigation-by-user-activation"
      className="h-screen w-full border-0"
    />
  );
}