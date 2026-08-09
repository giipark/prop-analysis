import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/modules/security/headers";

const nextConfig: NextConfig = {
  output: "standalone",
  async headers() {
    return [{ source: "/(.*)", headers: buildSecurityHeaders(process.env.NODE_ENV === "production") }];
  },
};

export default nextConfig;
