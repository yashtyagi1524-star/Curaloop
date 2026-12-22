import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep PDF.js (unpdf) out of the server bundle.
  serverExternalPackages: ["unpdf"],
  experimental: {
    serverActions: { bodySizeLimit: "5mb" }, // 4 MB uploads + form overhead
    middlewareClientMaxBodySize: "5mb",
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
