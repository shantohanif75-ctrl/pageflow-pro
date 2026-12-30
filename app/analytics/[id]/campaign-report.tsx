"use client";

type EventRow = {
  event_type: string;
  source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_id: string | null;
  utm_content: string | null;
  utm_term: string | null;
};

export default function CampaignReport({
  events,
}: {
  events: EventRow[];
}) {
  const campaigns = new Map<
    string,
    {
      name: string;
      id: string;
      ad: string;
      adset: string;
      source: string;
      views: number;
      clicks: number;
    }
  >();

  events.forEach((event) => {
    if (!event.utm_campaign && !event.utm_id) return;

    const key = event.utm_id || event.utm_campaign || "Unknown";

    if (!campaigns.has(key)) {
      campaigns.set(key, {
        name: event.utm_campaign || "Unnamed Campaign",
        id: event.utm_id || "Not available",
        ad: event.utm_content || "Not available",
        adset: event.utm_term || "Not available",
        source: event.source || "Unknown",
        views: 0,
        clicks: 0,
      });
    }

    const campaign = campaigns.get(key)!;

    if (event.event_type === "page_view") campaign.views++;
    if (event.event_type === "click") campaign.clicks++;
  });

  const rows = Array.from(campaigns.values()).sort(
    (a, b) => b.views - a.views
  );

  return (
    <section className="mb-7 rounded-2xl border bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold">
        Facebook & Ads Campaign Reports
      </h2>

      <p className="mb-5 mt-1 text-sm text-slate-500">
        Campaign-wise landing page visits and clicks.
      </p>

      {rows.length === 0 ? (
        <div className="rounded-xl bg-slate-50 p-6 text-center">
          <p className="font-semibold text-slate-600">
            No campaign data available yet.
          </p>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Campaign data will appear when visitors arrive through
            ads with the required URL Parameters.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="p-3">Campaign</th>
                <th className="p-3">Campaign ID</th>
                <th className="p-3">Ad Name</th>
                <th className="p-3">Ad Set</th>
                <th className="p-3">Visits</th>
                <th className="p-3">Clicks</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((campaign) => (
                <tr
                  key={campaign.id + campaign.name}
                  className="border-t"
                >
                  <td className="p-3 font-semibold">
                    {campaign.name}
                    <span className="mt-1 block text-xs text-slate-400">
                      {campaign.source}
                    </span>
                  </td>
                  <td className="p-3">{campaign.id}</td>
                  <td className="p-3">{campaign.ad}</td>
                  <td className="p-3">{campaign.adset}</td>
                  <td className="p-3 font-bold text-blue-600">
                    {campaign.views.toLocaleString()}
                  </td>
                  <td className="p-3 font-bold text-green-600">
                    {campaign.clicks.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}