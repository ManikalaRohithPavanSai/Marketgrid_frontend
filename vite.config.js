import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const PROD_CSP_META = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: https:",
  "connect-src 'self' http://localhost:8080 https:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

const PROD_CSP_HEADER = `${PROD_CSP_META}; frame-ancestors 'none'`;

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

function injectProductionCspPlugin(previewImage) {
  return {
    name: 'inject-production-csp',
    transformIndexHtml(html, ctx) {
      const withPreviewImage = html.replaceAll('__MARKETGRID_PREVIEW_IMAGE__', previewImage);
      if (ctx.server) return withPreviewImage; // Keep Vite HMR working in dev
      return withPreviewImage.replace(
        '</head>',
        `    <meta http-equiv="Content-Security-Policy" content="${PROD_CSP_META}" />\n  </head>`
      );
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const siteUrl = env.VITE_SITE_URL?.trim();
  let previewImage = '/marketgrid-preview.png';

  if (siteUrl) {
    let parsedSiteUrl;
    try {
      parsedSiteUrl = new URL(`${siteUrl.replace(/\/+$/, '')}/`);
    } catch {
      throw new Error('VITE_SITE_URL must be a valid absolute HTTP(S) URL.');
    }
    if (!['http:', 'https:'].includes(parsedSiteUrl.protocol)) {
      throw new Error('VITE_SITE_URL must use HTTP or HTTPS.');
    }
    previewImage = new URL('marketgrid-preview.png', parsedSiteUrl).href;
  }

  return {
    plugins: [react(), injectProductionCspPlugin(previewImage)],
    server: {
      port: 5173,
      headers: SECURITY_HEADERS,
      proxy: {
        '/api': {
          target: env.VITE_PROXY_TARGET || 'http://localhost:8080',
          changeOrigin: true,
          configure(proxy) {
            proxy.on('error', (_err, _req, res) => {
              if (!res.headersSent) {
                res.writeHead(503, { 'Content-Type': 'application/json' });
              }
              res.end(
                JSON.stringify({
                  message:
                    'API Gateway (localhost:8080) is not running. Start discovery-server (8761), services (8081–8085), and api-gateway (8080).',
                })
              );
            });
          },
        },
      },
    },
    preview: {
      headers: {
        ...SECURITY_HEADERS,
        'Content-Security-Policy': PROD_CSP_HEADER,
      },
    },
    build: {
      target: 'es2020',
      cssCodeSplit: true,
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom', 'react-router-dom'],
            icons: ['lucide-react'],
          },
        },
      },
    },
  };
});
