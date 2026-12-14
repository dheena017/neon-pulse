import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

function buildSdkScript(platform: string, adsenseClient: string): string {
  if (platform === 'crazygames') {
    return '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>';
  }
  if (platform === 'poki') {
    return '<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>';
  }
  if (platform === 'adsense' && adsenseClient) {
    const safeClient = adsenseClient.replace(/[^a-zA-Z0-9_-]/g, '');
    return [
      `<script async data-ad-frequency-hint="45s" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${safeClient}" crossorigin="anonymous"></script>`,
      `<script>window.adsbygoogle=window.adsbygoogle||[];var adBreak=adConfig=function(o){adsbygoogle.push(o);};</script>`,
    ].join('\n    ');
  }
  return '';
}

export default defineConfig(({command}) => {
  const platform = process.env.VITE_PLATFORM ?? '';
  const adsenseClient = process.env.VITE_ADSENSE_CLIENT ?? '';

  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Injects ONLY the target portal's SDK script on portal builds so
      // Poki QA never sees CrazyGames URLs (and vice versa) while keeping
      // local development free of blocked third-party script requests.
      {
        name: 'inject-platform-sdk',
        transformIndexHtml(html) {
          const tag = command === 'build' ? buildSdkScript(platform, adsenseClient) : '';
          return html.replace('<!-- PLATFORM_SDK_SCRIPT -->', tag);
        },
      },
    ],
    build: {
      emptyOutDir: true,
      assetsInlineLimit: 4096,
      sourcemap: false,
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
