import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/shop",
        destination: "https://www.gafaraleshe.com/shop",
        permanent: false,
      },
      { source: "/book", destination: "/booking", permanent: true },
    ];
  },
};

export default nextConfig;
