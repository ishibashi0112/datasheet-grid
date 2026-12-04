import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 開発時の Next.js の印が左下の ▲ に重なるので消す
  devIndicators: false,
};

export default nextConfig;
