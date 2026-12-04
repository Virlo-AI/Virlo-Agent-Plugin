# Virlo listings

Every directory, marketplace and registry Virlo is listed in or submitted to, in one place.

All MCP listings run on one hosted server: `https://dev.virlo.ai/api/mcp/mcp`. Tool names, descriptions and sign-in live only on that server. Directories get the URL, never a copy of the tools.

This repo is the hub. Its manifests are the source for every listing. Shared facts (version, server URL, homepage, repository, license, contact, legal links) live in [`source.json`](source.json). Each directory keeps its own hand-written description in its manifest, on purpose.

## Commands

```bash
node listings/check.mjs             # every manifest agrees with source.json (CI runs this on each PR)
node listings/check.mjs --mirrors   # also report drift in the per-client mirror repos
node listings/bump-version.mjs 0.5.2  # set one version everywhere, then check
node listings/mirrors.mjs write Virlo-AI/virlo-grok-plugin ../virlo-grok-plugin  # sync a local clone of a mirror
```

## Rules

1. **Never rename, move or delete** a repo, folder or manifest a directory reads. Installs and reviews point at these paths: `skills/`, `commands/`, `.claude-plugin/`, `.cursor-plugin/`, `.grok-plugin/`, `rakazo/`, `server.json`, `mcp.json`, `.mcp.json`, `plugin.json`, `context7.json`, and the repo names below.
2. **Never change** the server URL, the plugin name `virlo`, or the registry name `io.github.Virlo-AI/virlo`.
3. **A new directory** gets a row here first. If it needs its own manifest, add the file to this repo and to `source.json` `manifests`, so the check covers it.
4. **Placeholder-free files** go in their own folder (like `rakazo/`). The root `mcp.json` keeps `${env:VIRLO_API_KEY}` because Cursor's API key flow uses it.
5. **Prices** are never copied into a listing. Link to https://dev.virlo.ai/docs/credits.

## MCP directories and plugin marketplaces

Status read Dec 4 2026. "Unverified" means not checked against the directory itself yet.

| Directory | What it reads | Status |
| - | - | - |
| Claude Code marketplace (self-hosted) | This repo: `.claude-plugin/` | Live: `/plugin marketplace add Virlo-AI/Virlo-Agent-Plugin` |
| Claude Code marketplace (second repo) | Mirror `Virlo-AI/virlo-claude-plugin` | Live install command in that repo's README. Its manifest carries legal links, likely the Anthropic directory submission: unverified |
| skills.sh (`npx skills add`) | This repo: `skills/` | Live |
| Cursor marketplace | This repo `.cursor-plugin/` or mirror `Virlo-AI/Virlo-Cursor-Plugin` | Which one Cursor reads: unverified. Mirror on 0.4.3 until Virlo-AI/Virlo-Cursor-Plugin#1 merges |
| Grok Build (xai-org/plugin-marketplace) | Mirror `Virlo-AI/virlo-grok-plugin`, pinned at commit 4dc14db | PR [xai-org/plugin-marketplace#1733](https://github.com/xai-org/plugin-marketplace/pull/1733) open since Oct 28 2026 (#506 closed). Not live yet, although this repo's README shows the install command |
| OpenAI / Codex | This repo: `plugin.json` `extensions.com.openai` | Unverified |
| Official MCP registry | `server.json` | Not published under `io.github.Virlo-AI/virlo`. The only live entry is the older `io.github.arod90/virlo` 1.0.0 (Apr 1 2026), which points at `virlo-public-api-storefront` and lists an API key header as required |
| Context7 | `context7.json` | Unverified |
| Rakazo | This repo: `rakazo/` | Submitted Dec 4 2026, waiting for review. Approval pins the reviewed commit; later changes need a resubmit. Landing page https://virlo.ai/rakazo |
| treg | Their repo: `src/treg/catalog/virlo.yaml` | PR [superdesigndev/treg#119](https://github.com/superdesigndev/treg/pull/119) open, plus a vendor console application |

## Skill and integration repos

| Where | What | Status |
| - | - | - |
| Clawhub `short-form-market-research-brain` | Separate hand-written `SKILL.md` (VIRLO workspace `API/short-form-market-research-brain`) | Live, version 1.36.5. Not generated from this repo |
| Vellum | `Virlo-AI/virlo-integrations` `integrations/vellum` | Partner repo, its own skill and API client |

## REST API resellers

These need code in the reseller's repo and a funded Virlo key, so they are a separate track.

| Reseller | What it needs | Status |
| - | - | - |
| Monid (monid-ai/monid) | A connector PR (`connectors/virlo/`) plus an email to support@monid.ai | PR open Dec 4 2026: https://github.com/monid-ai/monid/pull/322 (15 endpoints, one-time agents as a job). Email to support@monid.ai from andres@virlo.ai pending. Prices are pinned as literals in the connector (Monid cannot read our `X-Credits-Used` header), so a Virlo price change needs a PR there too. Monid needs a funded Virlo key once accepted |

## Mirror repos

The per-client repos below hold copies of this repo's skills and commands. They stay where they are because live installs and the Grok PR point at them.

How a mirror syncs (`listings/mirrors.mjs`, rules in `source.json` `mirrors[].files`):

- The body of each skill and command comes from this repo.
- The mirror keeps its own frontmatter, the skill intro, and the **Setup**, **Keeping this skill updated** and **Present results** sections, plus the 401 troubleshooting row. Those differ per client (sign-in, install, what the client can render): edit them in the mirror repo.
- Mirror manifests get this repo's version and nothing else.
- `node listings/check.mjs --mirrors` (run in CI) says which mirror files are behind. To sync: clone the mirror, run `mirrors.mjs write`, open a PR there.

Not synced: `Virlo-Cursor-Plugin` `rules/virlo.mdc`, which is longer than this repo's rule and has wording Cursor relies on.

| Repo | Why it must stay |
| - | - |
| `Virlo-AI/virlo-claude-plugin` | Claude install command `--marketplace Virlo-AI/virlo-claude-plugin`. In step with this repo |
| `Virlo-AI/Virlo-Cursor-Plugin` | Cursor plugin repo. Sync PR Virlo-AI/Virlo-Cursor-Plugin#1 (0.4.3 to 0.5.1) |
| `Virlo-AI/virlo-grok-plugin` | Grok marketplace PR #1733 pins it at 4dc14db. Sync PR Virlo-AI/virlo-grok-plugin#1 (0.4.3 to 0.5.1); after it merges, #1733 needs the new sha |
