/** Site-wide settings. The name is a working title until Hassan and Mufti صاحب choose one (see lib/i18n.ts). */
export const SITE = {
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3010").replace(/\/$/, ""),
  apiPublicUrl: (process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8010/api").replace(/\/$/, ""),
  /** Optional privacy-friendly analytics (Plausible or Umami): script URL and site id. */
  analyticsSrc: process.env.NEXT_PUBLIC_ANALYTICS_SRC ?? "",
  analyticsId: process.env.NEXT_PUBLIC_ANALYTICS_ID ?? "",
};

