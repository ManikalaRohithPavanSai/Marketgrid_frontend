# MarketGrid Frontend (React + Liquid Glass Blue & Black)

React + Vite frontend wired to [marketgrid-backend](https://github.com/ManikalaRohithPavanSai/marketgrid-backend).

## Theme
Deep obsidian black & electric cobalt/cyan **Liquid Glass** UI featuring layered specular highlights, frosted `backdrop-filter` glass surfaces, pre-feathered GPU-composited caustic orbs, responsive container-query tables, and native `<dialog>` light-dismiss modals.

## Quick Start

1. Start the backend services in order:
   - `discovery-server` (`:8761`)
   - `user-service` (`:8081`), `vendor-service` (`:8082`), `product-service` (`:8083`), `order-service` (`:8084`), `payment-service` (`:8085`)
   - `api-gateway` (`:8080`)
2. Run this frontend:
   ```bash
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

## API Proxy & CORS
In development, Vite proxies `/api/*` directly to `http://localhost:8080` so requests work with zero CORS issues against the backend's Spring Cloud Gateway. For production deployments, set `VITE_API_BASE_URL` in `.env` (see `.env.example`).

## Search & Social Previews
The app includes a 1200×630 PNG preview and Open Graph/Twitter metadata. Set `VITE_SITE_URL` to the deployed frontend origin at build time so crawlers receive an absolute preview-image URL; without it, metadata uses the site-relative image path.

## Frontend Security Hardening
- **Production CSP**: Strict `Content-Security-Policy` (`script-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'none'` header) injected into `dist/index.html` and `vite preview` via [vite.config.js](vite.config.js).
- **Security Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, and `Cross-Origin-Resource-Policy: same-origin`.
- **Session & Token Safety**: JWT stored in `sessionStorage` (cleared on tab close, logout, JWT expiry, idle timeout of 30 min, or any `401 Unauthorized` response). Legacy `localStorage` tokens are wiped automatically. The Account page shows profile details without exposing session tokens.
- **Request & Input Hardening**: Relative `/api/*`-only fetch guard, 15s `AbortController` timeout, `sanitizeText` / `toSafePositiveInt` / `toSafeAmount` / `isValidEmail` validators, `maxLength` bounds, open-redirect protection on login redirects, double-submit `useRef` locks on auth/order/payment forms, and a global `ErrorBoundary`.
- **Recommended Production Server Headers** (Nginx / CDN / Backend):
  - Serve over HTTPS with `Strict-Transport-Security: max-age=31536000; includeSubDomains` (ramp up from short `max-age` first).
  - Restrict CORS `Access-Control-Allow-Origin` to your exact frontend origin.
  - On server-side logout endpoints, send `Clear-Site-Data: "cookies", "storage", "cache"`.
  - Long-term production auth can migrate from `sessionStorage` JWTs to `HttpOnly; Secure; SameSite=Lax` `__Host-` cookies.

## 60 fps Performance Across Laptop, Tablet & Phone
- **Zero-blur-pass ambient backdrop**: Giant `filter: blur()` orbs were replaced with pre-feathered multi-stop `radial-gradient` layers animated strictly on the GPU compositor via `transform: translate3d(...) scale(...)`.
- **Adaptive blur tiers**: `16px` blur on desktop, `10px` on tablets/phones (`<= 960px` or `pointer: coarse`), and zero-blur fallback for `prefers-reduced-transparency: reduce` or unsupported browsers.
- **No nested `backdrop-filter` passes**: Removed redundant blurs on inner buttons, table headers, and glyphs to eliminate GPU overdraw on mobile Safari, Android Chrome, and integrated laptop GPUs.
- **Compositor-only hover & progress animations**: Card hover lifts use `transform: translate3d` + pseudo-element `opacity`; password strength meter uses `transform: scaleX`.
- **Code splitting & scroll containment**: Route-level `React.lazy()` + `<Suspense>`, `manualChunks` (`react-vendor`, `icons`), `content-visibility: auto` on product/vendor cards, `contain: layout style`, `overscroll-behavior: contain`, `touch-action: manipulation`, and safe-area insets (`viewport-fit=cover`).
- **Motion control**: Respects `prefers-reduced-motion` and includes a Pause/Resume background motion toggle in the top bar (WCAG 2.2.2).

## Account roles
- **Customers** browse stores and products, place orders, and review their own orders and payment records.
- **Vendors** manage inventory for the store assigned to their account.
- **Administrators** manage store listings, user access, marketplace orders, and payment records.
- Sign-up creates customer accounts. Administrators assign vendor access and a store from **User Access**.
- Role changes apply when the account signs in again. The initial administrator must be provisioned by a trusted operator.
- Payment records remain pending until confirmed. A payment provider is not integrated, so records do not represent real settlement.

The Overview and Account pages are tailored to the signed-in role. Management routes and actions are also protected by the backend; hiding a control in the frontend is not the authorization boundary.
