#!/usr/bin/env node
// Keeps the per-client mirror repos in step with this hub.
//
//   node listings/mirrors.mjs check                  report drift (fetches public repos)
//   node listings/mirrors.mjs write <repo> <clone>   rewrite a local clone of one mirror
//
// What syncs, per file listed in source.json "mirrors[].files":
//   - The mirror keeps its own frontmatter (name, description: tuned per directory).
//   - The body comes from the hub file named in "from".
//   - "keepSections": "## " sections (and the intro before the first one) that
//     stay the mirror's own: install, sign-in and update steps differ per client.
//     Edit those in the mirror repo itself.
//   - "keepRows": table rows (matched by their first cell) the mirror keeps.
//   - Sections the hub no longer has are dropped.
// Mirror manifests get the hub version in every "version" field. Nothing else
// in a manifest changes.

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
export const source = JSON.parse(readFileSync(join(root, 'listings/source.json'), 'utf8'))

const lf = (s) => s.replace(/\r\n/g, '\n')

function splitFrontmatter(text) {
  const m = text.match(/^---\n[\s\S]*?\n---\n/)
  return m ? [m[0], text.slice(m[0].length)] : ['', text]
}

// Intro (before the first "## ") plus an ordered list of [heading, text].
function splitSections(body) {
  const parts = body.split(/^(?=## )/m)
  const intro = parts[0].startsWith('## ') ? '' : parts.shift()
  return { intro, sections: parts.map((p) => [p.split('\n', 1)[0].trim(), p]) }
}

export function syncMarkdown(hubText, mirrorText, rule = {}) {
  const [, hubBody] = splitFrontmatter(lf(hubText))
  const [mirrorFm, mirrorBody] = splitFrontmatter(lf(mirrorText))
  const keep = new Set(rule.keepSections ?? [])
  let body = hubBody
  if (keep.size) {
    const hub = splitSections(hubBody)
    const mirror = splitSections(mirrorBody)
    const mine = new Map(mirror.sections)
    body = (keep.has('intro') ? mirror.intro : hub.intro) +
      hub.sections.map(([h, text]) => (keep.has(h) && mine.has(h) ? mine.get(h) : text)).join('')
    // A kept section that was the last one may lack the blank line before the next.
    body = body.replace(/([^\n])\n(## )/g, '$1\n\n$2')
  }
  for (const prefix of rule.keepRows ?? []) {
    const theirs = mirrorBody.split('\n').find((l) => l.startsWith(prefix))
    if (theirs) body = body.split('\n').map((l) => (l.startsWith(prefix) ? theirs : l)).join('\n')
  }
  return mirrorFm + body
}

export function syncVersion(manifestText) {
  return lf(manifestText).replace(/("version":\s*")[^"]+(")/g, `$1${source.version}$2`)
}

// Returns [{ path, now, want }] for every mirror file; read(path) gives the
// mirror's current text or null.
export async function plan(mirror, read) {
  const out = []
  for (const [path, rule] of Object.entries(mirror.files)) {
    const now = await read(path)
    if (now == null) { out.push({ path, now, want: null }); continue }
    const hub = readFileSync(join(root, rule.from), 'utf8')
    out.push({ path, now: lf(now), want: syncMarkdown(hub, now, rule) })
  }
  for (const path of mirror.manifests) {
    const now = await read(path)
    out.push({ path, now: now == null ? null : lf(now), want: now == null ? null : syncVersion(now) })
  }
  return out
}

const raw = (repo) => async (path) => {
  const res = await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/${path}`)
  return res.ok ? res.text() : null
}

export async function report() {
  console.log('\nMirror repos (report only):')
  for (const m of source.mirrors) {
    const steps = await plan(m, raw(m.repo))
    const notes = steps
      .filter((s) => s.now !== s.want)
      .map((s) => (s.now == null ? `${s.path} missing` : `${s.path} behind the hub`))
    console.log(`  ${m.repo}: ${notes.length ? '\n    - ' + notes.join('\n    - ') : 'in step with hub'}`)
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, repo, dir] = process.argv.slice(2)
  if (cmd === 'check') await report()
  else if (cmd === 'write' && repo && dir) {
    const m = source.mirrors.find((x) => x.repo === repo)
    if (!m) throw new Error(`unknown mirror ${repo}`)
    const read = async (p) => (existsSync(join(dir, p)) ? readFileSync(join(dir, p), 'utf8') : null)
    for (const s of await plan(m, read)) {
      if (s.want == null) console.log(`skip ${s.path} (missing in mirror)`)
      else if (s.want !== s.now) { writeFileSync(join(dir, s.path), s.want); console.log(`wrote ${s.path}`) }
    }
  } else {
    console.error('usage: node listings/mirrors.mjs check | write <owner/repo> <local clone>')
    process.exit(1)
  }
}
