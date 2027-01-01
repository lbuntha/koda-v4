import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    // Vitest runs the same resolution as the app, so a test imports a skill by
    // the path the app uses. jsdom because activities are React components a
    // child clicks; there is nothing to assert about a round without a DOM.
    test: {
      environment: 'jsdom',
      globals: false,
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['src/skills/kit/testing/setup.ts'],
      restoreMocks: true,
      /*
       * A round test drives five whole questions through a real React tree —
       * mounting an activity, tapping every object, waiting on springs and on
       * the pause that lets the last number be heard. That is comfortably under
       * a second on an idle machine and intermittently over five when the suite
       * runs its files in parallel and the workers contend for CPU.
       *
       * Raised rather than shaved, because the tests are not doing anything
       * wasteful: the default budget was written for unit tests and these are
       * closer to integration. A flaky suite is worse than a slow one — it
       * teaches everybody to re-run rather than to read the failure.
       *
       * GitHub's shared machines run some of them four times slower still.
       */
      testTimeout: process.env.CI ? 60_000 : 20_000,
      /*
       * Leave headroom on an 8-core laptop that is also running the dev server,
       * Docker and a browser. With every core taken, workers sometimes failed to
       * start in time and round tests passed the budget above; two fewer workers
       * cost little and made those failures go away.
       */
      maxWorkers: 6,
    },
    build: {
      rollupOptions: {
        output: {
          /*
           * Keep the Firebase SDK in a chunk with a name we can point at.
           *
           * It is loaded only when a parent turns notifications on, and the
           * precache glob below excludes it by that name — otherwise every
           * child's tablet would download 100KB of messaging SDK during
           * install, for a feature most of them will never use. Rollup names
           * these `index.esm-<hash>.js` on its own, which is not something a
           * glob can single out.
           */
          manualChunks(id: string) {
            if (id.includes("node_modules/@firebase") || id.includes("node_modules/firebase")) {
              return "firebase";
            }
            /*
             * Words and lessons in files of their own.
             *
             * They were most of the main file and grow with every grade, which
             * kept pushing it at the precache limit below. Still imported
             * statically, so they are there before the first render and saved
             * for offline like the rest; and changing one lesson no longer
             * means downloading all of Koda again.
             */
            const words = id.match(/\/src\/(?:lib\/i18n|skills\/[^/]+)\/locales\/([\w-]+)\.json$/);
            if (words) return `words-${words[1]}`;
            if (/\/src\/(?:skills\/[^/]+\/lessons|curriculum\/course)\.json$/.test(id)) return "lessons";
            return undefined;
          },
        },
      },
    },

    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        // The child is told about an update and chooses when to take it. With
        // `autoUpdate` a new deploy can swap the app out mid-round and lose the
        // question they are on; nothing here is urgent enough to justify that.
        registerType: 'prompt',
        includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],

        manifest: {
          name: 'Learn with Koda',
          short_name: 'Koda',
          // What a parent reads on the install prompt and the store card. The
          // same promise as the sign-in screen: the three areas and the parent's
          // view of progress, without a feature list that goes stale as it grows.
          description:
            'Maths, reading and writing practice for children, with progress parents can see. Works offline, no ads.',
          lang: 'en',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          // Children hold a tablet whichever way they like, and the layout is
          // responsive, so locking orientation would only get in the way.
          orientation: 'any',
          background_color: '#F0F4FF',
          theme_color: '#6B46C1',
          categories: ['education', 'kids'],
          icons: [
            {src: '/icons/icon-64.png', sizes: '64x64', type: 'image/png'},
            {src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png'},
            {src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png'},
            // Android crops adaptive icons to a circle or squircle; these are
            // padded into the safe zone so the mark survives the crop.
            {
              src: '/icons/maskable-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/icons/maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },

        // The caching rules now live in `src/pwa/sw.ts` — a file we own, and so
        // a file a `push` handler can live in. See the comment at the top of it
        // and docs/PUSH.md §3. What is precached did not change with the move;
        // it is stated here and injected into the worker as `__WB_MANIFEST`.
        strategies: 'injectManifest',
        srcDir: 'src/pwa',
        // The source. The build still emits `/sw.js`, which matters: a worker
        // under a new name would leave every installed copy of Koda listening
        // for one that is never updated again.
        filename: 'sw.ts',
        injectManifest: {
          // Everything the app needs to run, so a cold start with no network
          // still reaches a playable lesson.
          globPatterns: [
            '**/*.{js,css,html,svg,png,ico,woff,woff2}',
            // Each companion has a still for results when 3D is unavailable.
            'assets/koda-full-*.webp',
            'assets/koda*-portrait-*.webp',
            // The Pre-K questions are pictures: without them there is no lesson.
            'assets/prek-*.webp',
            'grades/*.webp',
            'skills/prek-math/*.webp',
            'skills/prek-words/*.webp',
            'skills/prek-art/*.webp',
            'skills/kindergarten-math/*.webp',
            'skills/grade1-math/*.webp',
            'skills/grade2-math/*.webp',
            'skills/grade1-english/*.webp',
            'skills/grade2-english/*.webp',
            'skills/grade2-science/*.webp',
            'skills/grade3-science/*.webp',
            'skills/grade3-community/*.webp',
            'skills/grade3-english/*.webp',
            'skills/category-sort/*.svg',
            'skills/grade2-community/*.webp',
            'skills/grade1-science/*.webp',
            'skills/grade1-community/*.webp',
            'skills/kindergarten-community/*.webp',
            'skills/kindergarten-science/*.webp',
            'skills/kindergarten-english/*.webp',
          ],
          // …except the messaging SDK. A child playing a counting game offline
          // never needs it, and a parent turning notifications on is online by
          // definition — registering a token is a round trip. Precaching it
          // would put 100KB into every install to save nothing.
          globIgnores: ['**/node_modules/**/*', '**/firebase-*.js'],
          /*
           * The app bundle is precached however big it gets.
           *
           * Workbox refuses anything over 2 MiB by default, and the sixth skill
           * took the entry chunk past it — at which point the build fails rather
           * than quietly shipping an app that cannot start offline. Offline is
           * the requirement here, not an optimisation: a child on an unstable
           * connection needs the whole app on disk, so the ceiling moves and the
           * chunk stays precached. Loading skills only when opened would
           * shrink the first load, but it would also mean a lesson that fails to
           * open on a train, which is the worse trade.
           */
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        },

        devOptions: {
          // Lets the service worker be exercised with `npm run dev` instead of
          // only after a production build.
          enabled: true,
          type: 'module',
          // `injectManifest` builds our own worker in dev too, where the
          // precache manifest would otherwise be empty — this is what puts
          // index.html in it, so the navigation fallback has a page to be
          // bound to rather than throwing on the first navigation.
          navigateFallback: 'index.html',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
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
