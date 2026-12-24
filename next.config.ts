import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingRoot: path.resolve(__dirname),
  // Old package URLs from before the store moved to /store.
  async redirects() {
    return [{ source: "/package/:id", destination: "/store/:id", permanent: true }];
  },
  // Browsers must always re-check the service worker so updates roll out.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // No other site may show ours in a frame and trick players into clicking things.
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  images: {
    // Package images uploaded to Tebex are served from these hosts.
    remotePatterns: [
      { protocol: "https", hostname: "dunb17ur4ymx4.cloudfront.net" },
      { protocol: "https", hostname: "*.tebex.io" },
    ],
  },
};

export default nextConfig;
