"use client";

import { useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";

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
        const referrer = document.referrer;

        let source = "Direct";

        if (referrer) {
          try {
            const hostname = new URL(referrer).hostname
              .replace(/^www\./, "");

            source = hostname || "Referral";
          } catch {
            source = "Referral";
          }
        }

        const userAgent = navigator.userAgent;

        let device = "Desktop";

        if (/tablet|ipad/i.test(userAgent)) {
          device = "Tablet";
        } else if (/mobile|android|iphone/i.test(userAgent)) {
          device = "Mobile";
        }

        const { error } = await supabase
          .from("analytics_events")
          .insert({
            page_id: pageId,
            event_type: "page_view",
            source,
            device,
            referrer: referrer || null,
          });

        if (error) {
          console.error("Page tracking failed:", error.message);
        }
      } catch (error) {
        console.error("Analytics error:", error);
      }
    }

    trackVisit();
  }, [pageId]);

  return null;
}