import type { NextConfig } from "next";
import { join } from "node:path";

const api = process.env.API_INTERNAL_URL ?? "http://localhost:4000";

const config: NextConfig = {
  output: "standalone",
  compress: false,
  experimental: {
    // Downloads go through this proxy. Its default 30 s idle timeout cut APK downloads
    // on phones that pause the connection (screen off, weak signal).
    proxyTimeout: 60 * 60 * 1000,
    // Uploads (videos up to 40 MB) also go through it; the default cuts bodies at 10 MB.
    proxyClientMaxBodySize: "45mb",
  },
  outputFileTracingRoot: join(__dirname, "../.."),
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
};

export default config;
