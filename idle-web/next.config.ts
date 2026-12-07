import type { NextConfig } from "next";
const config: NextConfig = {
  env: { PRISTON_RUNTIME_V2_PLAYER: process.env.PRISTON_RUNTIME_V2_PLAYER === '1' ? '1' : '0' },
  distDir: process.env.PRISONIDLE_NEXT_DIST_DIR || '.next',
  ...(process.env.PRISONIDLE_BUILD_CPUS ? { experimental: { cpus: Number(process.env.PRISONIDLE_BUILD_CPUS) } } : {}),
  agentRules: false,
  devIndicators: false,
  allowedDevOrigins: ['127.0.0.1'],
  // Static application imports stay under idle-web; external corpora are served by request-time APIs.
  turbopack: { root: process.cwd() },
  // arquivos estáticos pesados da pasta public: o navegador guarda por um dia em vez de baixar a cada entrada
  async headers() {
    return [
      { source: '/menu-scenes/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: '/login/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: '/data/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=3600' }] },
    ];
  },
};
export default config;
