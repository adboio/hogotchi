import posthog from "posthog-js";

declare global {
  interface Window {
    posthog: typeof posthog;
  }
}

posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
  api_host: "/ingest",
  ui_host: "https://us.posthog.com",
  defaults: '2025-05-24',
  capture_exceptions: true,
  debug: true,
  __preview_remote_config: true,
  disable_product_tours: false,
});

if (typeof window !== 'undefined') {
  window.posthog = posthog;
}
