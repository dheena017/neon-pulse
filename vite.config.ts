import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

const PORTAL_PLATFORMS = new Set(['crazygames', 'poki', 'adsense']);

function escapeInlineScript(code: string): string {
  // Neutralize closing script tags and HTML comment openers so inlined JS
  // cannot prematurely terminate the enclosing <script> element.
  return code
    .replace(/<!--/g, '\\x3c!--')
    .replace(/(?<!\\)<\/script/gi, '<\\/script');
}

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

function inlinePortalBundlePlugin(): Plugin {
  return {
    name: 'inline-portal-bundle',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlAsset = bundle['index.html'];
      if (!htmlAsset || htmlAsset.type !== 'asset') {
        throw new Error('inline-portal-bundle: expected index.html asset in bundle');
      }

      let html = String(htmlAsset.source);
      const cssTags: string[] = [];
      const inlineScripts: string[] = [];

      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && fileName.endsWith('.css')) {
          const css = String(item.source);
          cssTags.push(`<style>${css}</style>`);
          const escapedName = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const linkRe = new RegExp(
            `<link\\b[^>]*rel=["']stylesheet["'][^>]*href=["']\\.?/?${escapedName}["'][^>]*>\\s*`,
            'gi'
          );
          html = html.replace(linkRe, '');
          delete bundle[fileName];
        } else if (item.type === 'chunk' && fileName.endsWith('.js')) {
          if (!item.isEntry) {
            throw new Error(`inline-portal-bundle: unexpected non-entry chunk "${fileName}"`);
          }
          inlineScripts.push(`<script>${escapeInlineScript(item.code)}</script>`);
          const escapedName = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const scriptRe = new RegExp(
            `<script\\b[^>]*src=["']\\.?/?${escapedName}["'][^>]*>\\s*</script>\\s*`,
            'gi'
          );
          html = html.replace(scriptRe, '');
          const preloadRe = new RegExp(
            `<link\\b[^>]*rel=["']modulepreload["'][^>]*href=["']\\.?/?${escapedName}["'][^>]*>\\s*`,
            'gi'
          );
          html = html.replace(preloadRe, '');
          delete bundle[fileName];
        }
      }

      if (cssTags.length > 0) {
        html = html.replace('</head>', () => `    ${cssTags.join('\n    ')}\n  </head>`);
      }
      if (inlineScripts.length > 0) {
        html = html.replace('</body>', () => `    ${inlineScripts.join('\n    ')}\n  </body>`);
      }

      htmlAsset.source = html;
    },
  };
}

export default defineConfig(({command}) => {
  const platform = process.env.VITE_PLATFORM ?? '';
  const adsenseClient = process.env.VITE_ADSENSE_CLIENT ?? '';
  const isPortalBuild = command === 'build' && PORTAL_PLATFORMS.has(platform);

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
          return html.replace('<!-- PLATFORM_SDK_SCRIPT -->', () => tag);
        },
      },
      ...(isPortalBuild ? [inlinePortalBundlePlugin()] : []),
    ],
    build: {
      emptyOutDir: true,
      assetsInlineLimit: 4096,
      sourcemap: false,
      ...(isPortalBuild
        ? {
            rolldownOptions: {
              output: {
                format: 'iife',
                codeSplitting: false,
              },
            },
          }
        : {}),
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
