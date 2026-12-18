# Vue Vapor interop bundle size repro

Five minimal apps that show how much `vaporInteropPlugin` adds to a production bundle in `vue@3.6.0-rc.20`.

Every app has the same two components:
- a parent that renders `Hello world {{ value }}`;
- a child that renders a `v-for` list inside `<ul v-if>`, with a `<p>` in the `v-else` branch.

The apps differ only in which components use `<script setup vapor>` and how the app is created:

| app | parent | child | created with |
|---|---|---|---|
| `all-vdom` | VDOM | VDOM | `createApp` |
| `all-vapor` | Vapor | Vapor | `createVaporApp` |
| `vdom-app-vapor-child` | VDOM | Vapor | `createApp(App).use(vaporInteropPlugin)` |
| `vapor-app-vdom-child` | Vapor | VDOM | `createVaporApp(App).use(vaporInteropPlugin)` |
| `vdom-app-lazy-vapor-child` | VDOM | Vapor, loaded with `defineAsyncComponent` | `createApp(App).use(vaporInteropPlugin)` |

## Run

```sh
pnpm install
pnpm measure            # sizes and per-package bytes for all apps
pnpm measure:patched    # vdom-app-vapor-child at each patch step (scripts/patch-steps.mjs)
```

`vite.config.js` sets `__VUE_OPTIONS_API__: false`.
Sizes are the sum of the emitted JS files.
gzip is Node's zlib at level 6.
"Initial gzip" is the chunk that `index.html` loads.
The per-package table attributes every byte of the minified output to its source through the source maps.
The build emits the maps only for this step and deletes them afterwards.

`pnpm-workspace.yaml` exempts `vue@3.6.0-rc.20` and its packages from pnpm's `minimumReleaseAge`, because rc.20 was published on 2026-12-18.

## Results (Node 24.11.0, pnpm 12.18.0, Vite 8.1.5, @vitejs/plugin-vue 6.0.8)

| app | raw | gzip | initial gzip |
|---|---:|---:|---:|
| all-vapor | 53 345 | 20 231 | 20 231 |
| all-vdom | 59 637 | 23 145 | 23 145 |
| vapor-app-vdom-child | 128 139 | 47 502 | 47 502 |
| vdom-app-lazy-vapor-child | 138 295 | 51 894 | 51 613 |
| vdom-app-vapor-child | 134 539 | 50 158 | 50 158 |

Minified bytes per package:

| app | shared | reactivity | runtime-core | runtime-dom | runtime-vapor |
|---|---:|---:|---:|---:|---:|
| all-vapor | 3 828 | 14 964 | 5 760 | 2 027 | 25 709 |
| all-vdom | 4 843 | 14 716 | 33 304 | 5 757 | 0 |
| vapor-app-vdom-child | 5 176 | 15 165 | 38 941 | 5 397 | 62 421 |
| vdom-app-lazy-vapor-child | 5 172 | 15 194 | 40 727 | 5 858 | 69 973 |
| vdom-app-vapor-child | 5 172 | 15 194 | 38 390 | 5 856 | 68 877 |

## Patch steps

`scripts/patch-steps.mjs` edits `runtime-vapor.esm-bundler.js` in memory through a Vite transform; `node_modules` is not modified.
Each edit must match exactly once, so the script fails loudly on any other Vue version.
The steps are cumulative and exist only to measure which parts of the plugin are optional; they are not a proposed fix.
Step `p5-no-vdom-in-vapor` breaks VDOM components inside a Vapor app.

| step | gzip of vdom-app-vapor-child |
|---|---:|
| unpatched | 50 158 |
| p1-no-enable-calls | 49 417 |
| p2-no-hydration | 47 959 |
| p3-no-transition | 47 912 |
| p4-no-keepalive-suspense | 47 790 |
| p5-no-vdom-in-vapor | 43 511 |

This repository measures size only.
We ran the behavioural checks for the patch steps (54 pages of a separate benchmark) elsewhere, and they are not included here.
