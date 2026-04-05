import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    output: "export",
    images: {
        unoptimized: true,
    },
    // Tauri uses custom protocol for loading files in production
    assetPrefix: process.env.NODE_ENV === "production" ? "" : undefined,
};

export default nextConfig;
