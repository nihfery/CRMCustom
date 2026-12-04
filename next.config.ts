import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  output: "standalone",
  outputFileTracingIncludes: { "/*": ["./THIRD_PARTY_NOTICES.txt"] },
  async redirects() {
    return [
      { source: "/settings/plans", destination: "/settings/general", permanent: false },
    ];
  },
};

export default nextConfig;
