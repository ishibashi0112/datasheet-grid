import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  cacheComponents: process.env.CC === '1',
};

export default nextConfig;
