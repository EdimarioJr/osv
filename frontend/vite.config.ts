import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import legacy from '@vitejs/plugin-legacy'
import postcss, { type AtRule, type Declaration, type Root } from 'postcss'
import presetEnv from 'postcss-preset-env'

/**
 * Navegadores-alvo: PCs antigos (Windows 7/8, Chrome parado na 109 ou menos).
 * O Tailwind v4 gera CSS moderno (oklch, @layer, @property, translate:/scale:/rotate:)
 * que o Chrome < 111 ignora, deixando a tela sem cores/layout. O plugin abaixo
 * reescreve o CSS final para um equivalente que esses navegadores entendem.
 */
const BROWSERS = ['chrome >= 64', 'edge >= 79', 'firefox >= 60', 'safari >= 12']

/** Divide "a b(c d) e" em ["a", "b(c d)", "e"] */
function splitTop(value: string): string[] {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of value.trim()) {
    if (ch === '(') depth++
    if (/\s/.test(ch) && depth === 0) {
      if (cur) out.push(cur)
      cur = ''
      continue
    }
    cur += ch
    if (ch === ')') {
      depth--
      // o minificador remove o espaço entre "var(a)var(b)"
      if (depth === 0) {
        out.push(cur)
        cur = ''
      }
    }
  }
  if (cur) out.push(cur)
  return out
}

/** @property não existe antes do Chrome 85: define os valores iniciais direto nos elementos. */
function propertyFallback() {
  return {
    postcssPlugin: 'ovs-property-fallback',
    OnceExit(root: Root) {
      const entries: { prop: string; value: string }[] = []
      root.walkAtRules('property', (at: AtRule) => {
        let initial: string | undefined
        at.walkDecls('initial-value', (d: Declaration) => { initial = d.value })
        if (initial !== undefined) entries.push({ prop: at.params.trim(), value: initial })
      })
      if (!entries.length) return
      const rule = postcss.rule({ selector: '*, ::before, ::after, ::backdrop' })
      entries.forEach((e) => rule.append(postcss.decl(e)))
      root.prepend(rule)
    },
  }
}
propertyFallback.postcss = true

/** translate/scale/rotate individuais só existem no Chrome 104+: gera equivalente com transform. */
function individualTransformFallback() {
  return {
    postcssPlugin: 'ovs-individual-transform-fallback',
    OnceExit(root: Root) {
      const jobs: { rule: postcss.Rule; fn: string; value: string }[] = []
      root.walkDecls(/^(translate|scale|rotate)$/, (decl) => {
        const rule = decl.parent
        if (!rule || rule.type !== 'rule') return
        jobs.push({ rule: rule as postcss.Rule, fn: decl.prop, value: decl.value })
      })
      for (const { rule, fn, value } of jobs) {
        const parts = splitTop(value)
        const arg = fn === 'rotate' ? parts.join(' ') : parts.join(', ')
        const sup = postcss.atRule({ name: 'supports', params: 'not (translate: 0)' })
        const copy = postcss.rule({ selector: rule.selector })
        copy.append(postcss.decl({ prop: 'transform', value: `${fn}(${arg})` }))
        sup.append(copy)
        const parent = rule.parent
        if (parent) parent.insertAfter(rule, sup)
      }
    },
  }
}
individualTransformFallback.postcss = true

function legacyCss(): Plugin {
  const processor = postcss([
    presetEnv({
      browsers: BROWSERS,
      stage: 2,
      features: {
        'oklab-function': { preserve: false },
        'cascade-layers': true,
        'nesting-rules': true,
      },
    }),
    propertyFallback(),
    individualTransformFallback(),
  ])
  return {
    name: 'ovs-legacy-css',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_opts, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === 'asset' && file.fileName.endsWith('.css')) {
          const css = typeof file.source === 'string' ? file.source : Buffer.from(file.source).toString('utf8')
          const res = await processor.process(css, { from: undefined })
          file.source = res.css
        }
      }
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    legacy({
      targets: ['chrome >= 49', 'edge >= 15', 'firefox >= 52', 'safari >= 10'],
      modernPolyfills: true,
    }),
    legacyCss(),
  ],
  build: {
    target: ['chrome64', 'edge79', 'firefox60', 'safari12'],
    cssTarget: 'chrome64',
  },
})
