import js from '@eslint/js'
import { readFileSync } from 'node:fs'
import * as espree from 'espree'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

// I nomi che ogni script mette a disposizione degli altri
const traLoro = Object.fromEntries(['icons', 'atlas', 'citta', 'valigia', 'quest', 'guida', 'salvataggi', 'piani', 'base', 'biglietti', 'programma', 'spese', 'moduli', 'carte', 'kippu', 'mappa-base', 'mappa-cartina', 'mappa-pannello', 'mappa-strada', 'mappa-foto', 'mappa-viste', 'mappa-pezzi', 'mappa-schede', 'mappa-cerca', 'mappa-consigli', 'mappa-ricordi', 'mappa-offline', 'mappa-comandi'].flatMap((f) => {
  const testo = readFileSync(new URL(`src/kippu/${f}.js`, import.meta.url), 'utf8')
  return espree.parse(testo, { ecmaVersion: 'latest' }).body.flatMap((n) => (n.declarations ?? (n.id ? [n] : [])).flatMap((d) => (d.id.type === 'Identifier' ? [d.id.name] : (d.id.properties ?? d.id.elements).map((p) => (p.value ?? p).name))))
}).map((n) => [n, 'writable']))

export default defineConfig([
  globalIgnores(['dist', 'test-results', 'playwright-report', 'src/kippu/{icons,atlas,citta}.js']),   // generati
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    // L'interfaccia: script classici che si vedono tra loro. Qui si cercano gli errori veri (nomi che non esistono, casi doppi), non lo stile
    files: ['src/kippu/{base,biglietti,programma,spese,moduli,carte,kippu,quest,guida,valigia,salvataggi,piani,mappa-*}.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, maplibregl: 'readonly', ...traLoro } },
    rules: { 'no-undef': 'error', 'no-duplicate-case': 'error', 'no-dupe-keys': 'error', 'no-const-assign': 'error', 'no-unreachable': 'error', 'no-redeclare': ['error', { builtinGlobals: false }] },
  },
  { files: ['public/sw.js'], extends: [js.configs.recommended], languageOptions: { globals: globals.serviceworker } },
])
