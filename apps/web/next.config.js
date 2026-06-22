/** @type {import("next").NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  trailingSlash: true,
  images: { unoptimized: true },
  async rewrites() {
    // Proxy API requests in dev to avoid CORS issues
    if (process.env.NODE_ENV === 'development') {
      return [
        {
          source: '/api/:path*',
          destination: 'http://localhost:3001/api/:path*',
        },
      ]
    }
    return []
  },
  // Skip trailing slash redirect for API routes so the proxy works correctly
  skipTrailingSlashRedirect: true,
}

// Increase proxy timeout for long-running LLM calls (default ~30s is too short)
if (process.env.NODE_ENV === 'development') {
  nextConfig.experimental = {
    ...nextConfig.experimental,
    proxyTimeout: 600_000, // 10 minutes — LLM calls can take a long time
  }
}

// For desktop/package build: static export (no server-side routing)
if (process.env.BUILD_EXPORT === '1') {
  nextConfig.output = 'export'
}

module.exports = nextConfig
