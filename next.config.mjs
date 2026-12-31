export default {
  devIndicators: false,
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_CLOUD: process.env.AMPLIFY_BACKEND_URL || "",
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
