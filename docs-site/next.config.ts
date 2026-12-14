import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  experimental: { globalNotFound: true },
  devIndicators: false,
};
export default nextConfig;
