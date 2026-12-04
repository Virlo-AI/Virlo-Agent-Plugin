#!/usr/bin/env node
// Checks that every Virlo listing manifest agrees with listings/source.json.
//
//   node listings/check.mjs            check this repo (exit 1 on any mismatch)
//   node listings/check.mjs --mirrors  also report drift in the per-client
//                                      mirror repos (report only, never fails)
//
// No dependencies. Reads files only; never writes.

import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = JSON.parse(readFileSync(join(root, 'listings/source.json'), 'utf8'))
const errors = []
const fail = (file, msg) => errors.push(`${file}: ${msg}`)

const get = (obj, path) =>
  path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj)

// Field names compared wherever they appear in a manifest (case-insensitive).
const sharedFields = {
  homepage: src.homepage,
  license: src.license,
  privacypolicyurl: src.legal.privacyPolicyUrl,
  termsofserviceurl: src.legal.termsOfServiceUrl,
  supporturl: src.legal.supportUrl,
}

function walk(file, node, path = '') {
  if (Array.isArray(node)) return node.forEach((v, i) => walk(file, v, `${path}.${i}`))
  if (!node || typeof node !== 'object') return
  for (const [key, value] of Object.entries(node)) {
    const here = path ? `${path}.${key}` : key
    const want = sharedFields[key.toLowerCase()]
    if (want !== undefined && typeof value === 'string' && value !== want)
      fail(file, `${here} is "${value}", expected "${want}"`)
    if (key === 'repository') {
      const url = typeof value === 'string' ? value : value?.url
      if (url !== src.repository) fail(file, `${here} is "${url}", expected "${src.repository}"`)
    }
    if ((key === 'author' || key === 'owner') && value && typeof value === 'object') {
      for (const f of ['name', 'email', 'url'])
        if (value[f] !== undefined && value[f] !== src.author[f])
          fail(file, `${here}.${f} is "${value[f]}", expected "${src.author[f]}"`)
    }
    walk(file, value, here)
  }
}

for (const [file, rules] of Object.entries(src.manifests)) {
  const abs = join(root, file)
  if (!existsSync(abs)) { fail(file, 'missing'); continue }
  const text = readFileSync(abs, 'utf8')
  let json
  try { json = JSON.parse(text) } catch (e) { fail(file, `invalid JSON: ${e.message}`); continue }

  for (const p of rules.versions ?? [])
    if (get(json, p) !== src.version) fail(file, `${p} is "${get(json, p)}", expected "${src.version}"`)
  for (const p of rules.names ?? [])
    if (get(json, p) !== src.pluginName) fail(file, `${p} is "${get(json, p)}", expected "${src.pluginName}"`)
  for (const p of rules.serverUrls ?? [])
    if (get(json, p) !== src.serverUrl) fail(file, `${p} is "${get(json, p)}", expected "${src.serverUrl}"`)
  if (rules.noPlaceholders && text.includes('${'))
    fail(file, 'contains a ${...} placeholder (some directories reject these)')
  walk(file, json)
}

// server.json registry name is a public identity: never changes.
const server = JSON.parse(readFileSync(join(root, 'server.json'), 'utf8'))
if (server.name !== src.mcpRegistryName)
  fail('server.json', `name is "${server.name}", expected "${src.mcpRegistryName}"`)

// context7 rules must point at the live server.
const c7 = readFileSync(join(root, 'context7.json'), 'utf8')
if (!c7.includes(src.serverUrl)) fail('context7.json', `does not mention ${src.serverUrl}`)

// README version badge.
const readme = readFileSync(join(root, 'README.md'), 'utf8')
const badge = readme.match(/badge\/version-([0-9.]+)-/)
if (!badge || badge[1] !== src.version)
  fail('README.md', `version badge is "${badge?.[1]}", expected "${src.version}"`)

for (const file of src.mustExist)
  if (!existsSync(join(root, file))) fail(file, 'missing (directories and installers read this path)')

if (errors.length) {
  console.error(`Listings check: ${errors.length} problem(s)\n` + errors.map((e) => `  - ${e}`).join('\n'))
  process.exitCode = 1
} else {
  console.log(`Listings check: OK (${Object.keys(src.manifests).length} manifests, version ${src.version})`)
}

// ---- mirrors (report only) -------------------------------------------------
if (process.argv.includes('--mirrors')) {
  const raw = async (repo, path) => {
    const res = await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/${path}`)
    return res.ok ? res.text() : null
  }
  console.log('\nMirror repos (report only):')
  for (const m of src.mirrors) {
    const notes = []
    for (const path of m.manifests) {
      const text = await raw(m.repo, path)
      if (text == null) { notes.push(`${path} missing`); continue }
      const versions = [...text.matchAll(/"version":\s*"([^"]+)"/g)].map((x) => x[1])
      const off = versions.filter((v) => v !== src.version)
      if (off.length) notes.push(`${path} version ${[...new Set(off)].join(', ')} (hub ${src.version})`)
    }
    for (const path of ['.mcp.json', 'mcp.json']) {
      const text = await raw(m.repo, path)
      if (text != null && !text.includes(src.serverUrl)) notes.push(`${path} does not point at ${src.serverUrl}`)
    }
    for (const path of src.mirroredFiles) {
      const [mine, theirs] = [readFileSync(join(root, path), 'utf8'), await raw(m.repo, path)]
      if (theirs == null) notes.push(`${path} missing`)
      else if (theirs.replace(/\r\n/g, '\n') !== mine.replace(/\r\n/g, '\n')) notes.push(`${path} differs from hub`)
    }
    console.log(`  ${m.repo}: ${notes.length ? '\n    - ' + notes.join('\n    - ') : 'in step with hub'}`)
  }
}
