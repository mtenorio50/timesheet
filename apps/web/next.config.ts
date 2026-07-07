import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@timesheet/core"],
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
