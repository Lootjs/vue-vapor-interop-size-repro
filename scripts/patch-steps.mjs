// Measurement-only experiment: cumulative in-memory edits of
// @vue/runtime-vapor/dist/runtime-vapor.esm-bundler.js (3.6.0-rc.20), applied by a Vite transform.
// node_modules is never modified. Every edit must match exactly once or the build fails.

// Remove an object-literal method of vaporInteropImpl (one-tab indented, ends with "\n\t},").
const dropMethod = name => [new RegExp(`\\n\\t${name}\\([^\\n]*\\{\\n[\\s\\S]*?\\n\\t\\},`), `\n\t${name}: void 0,`]
const dropLine = line => [line, '']

export const STEPS = [
  { name: 'p1-no-enable-calls', note: 'vaporInteropPlugin no longer calls enableDynamicSlots / enableCustomElementProp / enableScopeId',
    // anchored to the plugin body: the same calls also exist elsewhere in the file
    edits: [['\tsetInteropEnabled();\n\tenableDynamicSlots();\n\tenableCustomElementProp();\n\tenableScopeId();\n', '\tsetInteropEnabled();\n']] },
  { name: 'p2-no-hydration', note: '+ vaporInteropImpl.hydrate / hydrateSlot / hydrateSlotOutlet removed',
    edits: [dropMethod('hydrate'), dropMethod('hydrateSlot'), dropMethod('hydrateSlotOutlet')] },
  { name: 'p3-no-transition', note: '+ setApplyTransitionHooks call and transition members of vaporInteropImpl removed',
    edits: [dropLine('\tsetApplyTransitionHooks(applyTransitionHooksImpl);\n'), dropMethod('setTransitionHooks'),
      ['\tgetTransitionElement: getInteropTransitionElement,\n', '\tgetTransitionElement: void 0,\n'],
      dropMethod('forEachGroupChild'), dropMethod('hasTransitionChild')] },
  { name: 'p4-no-keepalive-suspense', note: '+ activate / deactivate / enterDeferred removed, enableSuspense call removed',
    edits: [dropMethod('activate'), dropMethod('deactivate'), dropMethod('enterDeferred'),
      dropLine('\tif (isSuspenseEnabled$1) enableSuspense();\n')] },
  { name: 'p5-no-vdom-in-vapor', note: '+ app._context.vdom removed (breaks VDOM components inside a Vapor app)',
    edits: [[/\n\tconst internals = ensureRenderer\(\)\.internals;\n\tapp\._context\.vdom = \{[\s\S]*?\n\t\};/, '']] },
]

const count = (code, from) => typeof from === 'string'
  ? code.split(from).length - 1
  : (code.match(new RegExp(from.source, 'g')) || []).length

// Vite plugin applying every step up to and including `stepName`.
export function patchPlugin(stepName) {
  const idx = STEPS.findIndex(s => s.name === stepName)
  if (idx < 0) throw new Error(`unknown step ${stepName}; known: ${STEPS.map(s => s.name).join(', ')}`)
  const edits = STEPS.slice(0, idx + 1).flatMap(s => s.edits)
  return {
    name: 'patch-runtime-vapor',
    enforce: 'pre',
    transform(code, id) {
      if (!/runtime-vapor[\\/]dist[\\/]runtime-vapor\.esm-bundler\.js$/.test(id.split('?')[0])) return
      for (const [from, to] of edits) {
        const n = count(code, from)
        if (n !== 1) throw new Error(`[${stepName}] edit matched ${n} times: ${String(from).slice(0, 80)}`)
        code = code.replace(from, to)
      }
      return { code, map: null }
    },
  }
}
