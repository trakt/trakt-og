import { bindings, defineConfig, exports } from 'cf/config';

// The adapter reads this at build time and writes the Worker's deploy settings to `.cloudflare/output/`, which
// `cf deploy` uploads.
export default defineConfig({
  worker: {
    name: 'trakt-og',
    compatibilityDate: '2026-09-29',
    compatibilityFlags: ['nodejs_compat'],
    // Served only on og.trakt.tv. The deploy creates the DNS record and cert (same pattern as the auth worker).
    domains: ['og.trakt.tv'],
    workersDev: false,
    observability: { enabled: true },
    // The live page's one refresher for the whole world (src/lib/live/WatchingNowLive.ts). vite.config.ts exports the
    // class from the built worker, since SvelteKit's adapter doesn't.
    env: {
      WATCHING_NOW_LIVE: bindings.durableObject({ worker: 'trakt-og', exportName: 'WatchingNowLive' }),
    },
    exports: {
      WatchingNowLive: exports.durableObject({ storage: 'sqlite' }),
    },
  },
});
