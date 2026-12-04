#!/usr/bin/env node
// Sets one version across every listing manifest, the README badge and
// listings/source.json, then runs the check.
//
//   node listings/bump-version.mjs 0.5.2
//
// Edits only the version strings (formatting is kept), so a bump diff shows
// nothing but version lines.

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const next = process.argv[2]
if (!/^\d+\.\d+\.\d+$/.test(next ?? '')) {
  console.error('usage: node listings/bump-version.mjs <major.minor.patch>')
  process.exit(1)
}

const srcPath = join(root, 'listings/source.json')
const src = JSON.parse(readFileSync(srcPath, 'utf8'))
const prev = src.version
const esc = prev.replace(/\./g, '\\.')

const files = Object.entries(src.manifests)
  .filter(([, rules]) => rules.versions?.length)
  .map(([file]) => file)

for (const file of [...files, 'listings/source.json']) {
  const abs = join(root, file)
  const text = readFileSync(abs, 'utf8')
  writeFileSync(abs, text.replace(new RegExp(`("version":\\s*")${esc}(")`, 'g'), `$1${next}$2`))
}
const readme = join(root, 'README.md')
writeFileSync(readme, readFileSync(readme, 'utf8').replace(`badge/version-${prev}-`, `badge/version-${next}-`))

console.log(`version ${prev} -> ${next}`)
execFileSync(process.execPath, [join(root, 'listings/check.mjs')], { stdio: 'inherit' })
