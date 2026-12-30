import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { url as accountsUrl } from "./src/account/dexo-account-config.js";

// Self-contained CSP injected into the production build only (the dev server needs
// eval/HMR, which the policy would block). Everything is first-party — no CDNs —
// except the Supabase project behind dexo.games accounts. Profile pictures are data: URLs.
const CSP =
  "default-src 'self'; " +
  "script-src 'self' 'unsafe-inline'; " +
  "style-src 'self' 'unsafe-inline'; " +
  "font-src 'self'; " +
  "img-src 'self' data:; " +
  `connect-src 'self' https://dexo.games ${accountsUrl};`;

function injectCspOnBuild(): Plugin {
  return {
    name: "inject-csp-on-build",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace(
        "</title>",
        `</title>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}">`,
      );
    },
  };
}

export default defineConfig({
  base: "/",
  plugins: [react(), injectCspOnBuild()],
});
