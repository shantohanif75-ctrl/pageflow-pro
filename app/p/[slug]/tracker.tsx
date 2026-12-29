"use client";

import { useEffect, useRef } from "react";

type Props = {
  pageId: string;
};

export default function PageTracker({ pageId }: Props) {
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;

    tracked.current = true;

    async function trackVisit() {
      try {
        const params = new URLSearchParams(window.location.search);
        const utmSource = params.get("utm_source");
        const referrer = document.referrer;

        let source = "Direct";

        if (utmSource?.trim()) {
          source = utmSource.trim().slice(0, 100);
        } else if (referrer) {
          try {
            const hostname = new URL(referrer).hostname
              .replace(/^www\./, "");

            if (hostname.includes("facebook")) {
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
              source = hostname || "Referral";
            }
          } catch {
            source = "Referral";
          }
        }

        const userAgent = navigator.userAgent;

        let device = "Desktop";

        if (/ipad|tablet/i.test(userAgent)) {
          device = "Tablet";
        } else if (/mobile|android|iphone/i.test(userAgent)) {
          device = "Mobile";
        }

        const response = await fetch("/api/track", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            pageId,
            eventType: "page_view",
            source,
            device,
            referrer: referrer || null,
          }),
          keepalive: true,
        });

        if (!response.ok) {
          console.error(
            "Page tracking failed:",
            response.status
          );
        }
      } catch (error) {
        console.error("Analytics error:", error);
      }
    }

    trackVisit();
  }, [pageId]);

  return null;
}