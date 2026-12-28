const isDemo = process.env.NEXT_PUBLIC_DEMO === 'true';

/** @type {import('next').NextConfig} */
export default {
  env: { NEXT_PUBLIC_DEMO: String(isDemo) },
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  // The demo is a static site, so files that need a server (*.server.js) are left out.
  pageExtensions: isDemo ? ['js'] : ['server.js', 'js'],
  output: isDemo ? 'export' : undefined,
  poweredByHeader: false,
};
