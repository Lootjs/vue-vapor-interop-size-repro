// Builds every app in apps/ with vite.config.js (production) and prints:
//  - raw and gzip size of all emitted JS, and of the initial chunk (the one index.html loads);
//  - minified bytes per @vue/* package, attributed through the source maps.
//
//   node scripts/measure.mjs                    all apps, unpatched
//   node scripts/measure.mjs --patch <step>     interop apps with a patch step (see patch-steps.mjs)
//   node scripts/measure.mjs --all-patch-steps  vdom-app-vapor-child at every patch step
import { build } from 'vite'
import { readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { STEPS, patchPlugin } from './patch-steps.mjs'

const root = join(import.meta.dirname, '..')
const args = process.argv.slice(2)
const apps = readdirSync(join(root, 'apps')).sort()

let runs
if (args.includes('--all-patch-steps')) runs = [null, ...STEPS.map(s => s.name)].map(step => ({ app: 'vdom-app-vapor-child', step }))
else if (args.includes('--patch')) runs = apps.filter(a => a.includes('-child')).map(app => ({ app, step: args[args.indexOf('--patch') + 1] }))
else runs = apps.map(app => ({ app, step: null }))

const B64 = Object.fromEntries([...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'].map((c, i) => [c, i]))
function decodeVLQ(s) {
  const out = []; let v = 0, shift = 0
  for (const c of s) { const d = B64[c]; v += (d & 31) << shift; if (d & 32) shift += 5; else { out.push(v & 1 ? -(v >>> 1) : v >>> 1); v = 0; shift = 0 } }
  return out
}
const PKGS = ['shared', 'reactivity', 'runtime-core', 'runtime-dom', 'runtime-vapor']
const pkgOf = src => PKGS.find(p => src.includes(`@vue/${p}/`)) || (src.includes('node_modules') ? 'other' : 'app')

// Bytes of one generated file per source package, from its source map.
function attribute(code, map, totals) {
  const lines = code.split('\n'); let src = 0
  map.mappings.split(';').forEach((lineMap, li) => {
    const line = lines[li] ?? ''; let col = 0; const segs = []
    for (const seg of lineMap.split(',').filter(Boolean)) {
      const v = decodeVLQ(seg); col += v[0]; if (v.length > 1) src += v[1]
      segs.push([col, v.length > 1 ? map.sources[src] : null])
    }
    segs.forEach(([c, s], i) => {
      const end = i + 1 < segs.length ? segs[i + 1][0] : line.length
      const k = s ? pkgOf(s) : 'unmapped'; totals[k] = (totals[k] || 0) + (end - c)
    })
  })
}

const rows = []
for (const { app, step } of runs) {
  const outDir = join(root, 'dist', step ? `${app}@${step}` : app)
  await build({
    configFile: join(root, 'vite.config.js'), root: join(root, 'apps', app), logLevel: 'silent',
    plugins: step ? [patchPlugin(step)] : [],
    build: { outDir, emptyOutDir: true, sourcemap: 'hidden' },
  })
  const assets = join(outDir, 'assets')
  const entry = /src="[^"]*assets\/([^"]+\.js)"/.exec(readFileSync(join(outDir, 'index.html'), 'utf8'))[1]
  const r = { name: step ? `${app}@${step}` : app, raw: 0, gzip: 0, initialGzip: 0, totals: {} }
  for (const f of readdirSync(assets).filter(f => f.endsWith('.js'))) {
    const code = readFileSync(join(assets, f), 'utf8'); const gz = gzipSync(code).length
    r.raw += Buffer.byteLength(code); r.gzip += gz; if (f === entry) r.initialGzip = gz
    attribute(code, JSON.parse(readFileSync(join(assets, f + '.map'), 'utf8')), r.totals)
  }
  // keep the uploaded-size numbers clean: maps are only used for attribution
  for (const f of readdirSync(assets).filter(f => f.endsWith('.map'))) rmSync(join(assets, f))
  rows.push(r)
}

const pad = (s, n) => String(s).padStart(n)
console.log('\nJS size (gzip = zlib level 6)\n')
console.log('app'.padEnd(46) + pad('raw', 9) + pad('gzip', 9) + pad('initial gzip', 14))
for (const r of rows) console.log(r.name.padEnd(46) + pad(r.raw, 9) + pad(r.gzip, 9) + pad(r.initialGzip, 14))
const cols = [...PKGS, 'app', 'other', 'unmapped']
console.log('\nMinified bytes per package (from source maps)\n')
console.log('app'.padEnd(46) + cols.map(c => pad(c, 14)).join(''))
for (const r of rows) console.log(r.name.padEnd(46) + cols.map(c => pad(r.totals[c] || 0, 14)).join(''))
