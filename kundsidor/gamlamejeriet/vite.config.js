// Bygger Gamla Mejeriets sajt till statiska filer i public/kund/gamlamejeriet/.
// Varje sida förrenderas till en egen HTML-fil (scripts/prerender.mjs). Cloudflare har inget byggsteg,
// så byggresultatet checkas in.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/kund/gamlamejeriet/',
  publicDir: 'static',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: '../../public/kund/gamlamejeriet',
    // Bilderna laddas upp direkt till public/kund/gamlamejeriet/bilder/, så mappen får inte tömmas.
    emptyOutDir: false,
    assetsDir: 'filer',
    // Ingen preload-polyfill: den skulle bli ett inbäddat skript, som CSP:n stoppar.
    modulePreload: { polyfill: false },
  },
});
