import type { NextConfig } from 'next';
import { NEXT_DEV_INDICATOR_POSITION } from './config/dev_config';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: { position: NEXT_DEV_INDICATOR_POSITION },
};

export default nextConfig;
