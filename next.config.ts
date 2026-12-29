import type { NextConfig } from "next";

// Every page is static: `next build` writes the site to out/, and Cloudflare
// serves it from there. The form endpoints live in worker/.
const nextConfig: NextConfig = { output: "export" };

export default nextConfig;
