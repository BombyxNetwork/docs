import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  output: 'export',
  images: { unoptimized: true },
  experimental: { globalNotFound: true },
  devIndicators: false,
  turbopack: {
    root: path.resolve(__dirname, '..'),
    resolveAlias: Object.fromEntries(['unified', 'remark-parse', 'remark-gfm', 'react-markdown'].map(name => [name, './node_modules/' + name])),
  },
};
export default nextConfig;
