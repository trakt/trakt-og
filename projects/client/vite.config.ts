import adapter from '@sveltejs/adapter-cloudflare';
import type { Adapter } from '@sveltejs/kit';
import { sveltekit } from '@sveltejs/kit/vite';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { Features } from 'lightningcss';
import { appendFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { prepareTestI18nProject } from './.vite/prepareTestI18nProject.ts';
import { redirectParaglide } from './.vite/redirectParaglide.ts';

// Cloudflare needs a Durable Object's class exported from the worker's own module, and SvelteKit's adapter only
// exports the request handler. The production server build gets the class as an entry of its own, which wrangler
// deploys as is. Dev never loads it: the adapter's dev stand-in for `cloudflare:workers` has no `DurableObject`.
const WATCHING_NOW_LIVE_ENTRY = 'entries/watching-now-live';

const withWatchingNowLive = (base: Adapter): Adapter => ({
  ...base,
  async adapt(builder) {
    await base.adapt(builder);
    await appendFile(
      '.svelte-kit/cloudflare/worker/index.js',
      `\nexport { WatchingNowLive } from './server/${WATCHING_NOW_LIVE_ENTRY}.js';\n`,
    );
  },
});

// Vitest cannot read the CDN-hosted inlang modules offline, so tests generate paraglide from a local project built out
// of the base locale's messages (`prepareTestI18nProject`), and redirect imports there. Dev and builds use the real
// project and write generated output to `src/lib/paraglide`.
const IS_VITEST = Boolean(process.env.VITEST);
const TEST_I18N_DIR = path.join(import.meta.dirname, 'node_modules/vitest-i18n');
const PARAGLIDE = IS_VITEST
  ? {
      project: prepareTestI18nProject({
        i18nDir: path.join(import.meta.dirname, 'i18n'),
        testDir: TEST_I18N_DIR,
      }),
      outdir: path.join(TEST_I18N_DIR, 'paraglide'),
    }
  : {
      project: './i18n/project.inlang',
      outdir: './src/lib/paraglide',
    };

export default defineConfig(({ mode }) => ({
  css: {
    lightningcss: {
      // Its light-dark() fallback swaps in variables that each token resolves once on :root, so a band forced to
      // `color-scheme: dark` kept the light theme's colors in production.
      exclude: Features.LightDark,
    },
  },
  define: {
    // Inlined at build time, like trakt-web. Dev reads `.env.development`, builds and deploys read `.env.production`.
    TRAKT_CLIENT_ID: JSON.stringify(loadEnv(mode, process.cwd(), 'TRAKT_').TRAKT_CLIENT_ID ?? ''),
  },
  optimizeDeps: {
    // Found late, Vite reloads the page mid sign-in and its API reads go out again.
    include: ['@trakt/api'],
  },
  plugins: [
    paraglideVitePlugin(PARAGLIDE),
    IS_VITEST &&
      redirectParaglide({
        from: path.join(import.meta.dirname, 'src/lib/paraglide'),
        to: PARAGLIDE.outdir,
      }),
    {
      name: 'zod-openapi-shim',
      enforce: 'pre',
      // The real package's CommonJS build bundles a second copy of zod into the pages and the Worker.
      resolveId(source) {
        if (source !== '@anatine/zod-openapi') return null;
        return fileURLToPath(new URL('./src/lib/zodOpenApiShim.ts', import.meta.url));
      },
    },
    {
      name: 'watching-now-live-entry',
      apply: 'build',
      config: () => ({
        environments: {
          ssr: {
            build: {
              rolldownOptions: {
                input: {
                  [WATCHING_NOW_LIVE_ENTRY]: fileURLToPath(
                    new URL('./src/lib/live/WatchingNowLive.ts', import.meta.url),
                  ),
                },
              },
            },
          },
        },
      }),
    },
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true),
      },
      adapter: withWatchingNowLive(adapter()),
    }),
  ],
  test: {
    alias: { 'cloudflare:workers': fileURLToPath(new URL('./src/test/cloudflareWorkers.ts', import.meta.url)) },
    passWithNoTests: true,
    setupFiles: ['src/test/memoryStorage.ts'],
    projects: [
      {
        extends: true,
        test: { name: 'node', include: ['src/**/*.spec.ts', 'scripts/**/*.spec.ts'], exclude: ['**/*.dom.spec.ts'] },
      },
      // Mounts components in a DOM, where only Svelte's browser build runs: keyed each blocks check their keys there.
      {
        extends: true,
        resolve: { conditions: ['browser'] },
        test: { name: 'dom', include: ['src/**/*.dom.spec.ts'], environment: 'happy-dom' },
      },
    ],
  },
}));
