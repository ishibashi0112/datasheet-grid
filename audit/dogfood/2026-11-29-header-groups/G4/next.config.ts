import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  cacheComponents: process.env.CACHE_COMPONENTS === '1',
};

export default nextConfig;
