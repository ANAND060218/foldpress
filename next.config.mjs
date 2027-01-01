import { readFileSync } from "node:fs";
const config = readFileSync("amplify.jsonc", "utf8");
export default {
  devIndicators: false,
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_CLOUD: process.env.AMPLIFY_BACKEND_URL || "",
    NEXT_PUBLIC_GOOGLE:
      /"clientId"\s*:\s*"[^"]+\.apps\.googleusercontent\.com"/.test(config)
        ? "on"
        : "",
    NEXT_PUBLIC_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY || "",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "microphone=(self), camera=(), geolocation=()",
          },
        ],
      },
    ];
  },
};
