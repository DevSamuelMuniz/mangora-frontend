import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    localPatterns: [
      { pathname: "/**", search: "" },
      { pathname: "/mascots/**", search: "?v=transparent-20260906" },
    ],
  },
  async headers() {
    const isDevelopment = process.env.NODE_ENV !== "production";
    // Vercel Toolbar resources: https://vercel.com/docs/vercel-toolbar/managing-toolbar#using-a-content-security-policy
    const contentSecurityPolicy = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://www.googletagmanager.com https://vercel.live https://cdn.jsdelivr.net${isDevelopment ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline' https://vercel.live",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https://vercel.live https://assets.vercel.com",
      "connect-src 'self' https://cdn.jsdelivr.net https://api.mangora.com.br https://www.google-analytics.com https://region1.google-analytics.com https://vercel.live wss://ws-us3.pusher.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io",
      "frame-src 'self' blob: https://vercel.live",
      // OCR local do assistente de cadastro: worker do Tesseract.js.
      "worker-src 'self' blob: https://cdn.jsdelivr.net",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      "upgrade-insecure-requests",
    ].join("; ");

    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), browsing-topics=()" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
        ...(isDevelopment ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" }]),
      ],
    }];
  },
};

// Sentry só entra no build quando há DSN; sem DSN o build é o atual.
// connect-src acima libera apenas os endpoints de ingestão do Sentry.
const sentryDsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
export default sentryDsn
  ? withSentryConfig(nextConfig, { silent: true, sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN } })
  : nextConfig;
