# Changelog

## 0.1.15-dsh.3 — 2026-11-27

- **Thinking process in dsh-go**: Quick `thinking_delta` events are translated to
  `reasoning_content` and displayed as thinking blocks in DSH. DSH requests now
  default to `thinking_effort: high` when the client sends no effort
  (`dshThinkingEffort`, configurable: off/low/medium/high/max).
- AWS Quick model metadata now advertises its reasoning levels, so Magpie/DSH can
  offer a thinking-effort selector.

## 0.1.15-dsh.2 — 2026-11-27

- `advanced` is now sent to Quick unchanged by default (`agent_mode: "advanced"`).
  `dshAdvancedFallback` is now opt-in only; enable it when the account's Quick
  plan has no advanced tier.

## 0.1.15-dsh.1 — 2026-11-27

DSH / dsh-go compatibility release, based on upstream `magpie-aws-quick` 0.1.14.

### Fixed

- DSH sends its operator `prompt-inject.md` as a `<project_instructions>…</dsh_boost>`
  system message containing red-team test material. Amazon Quick's server-side
  content filter rejected the whole turn with:
  `The model's content filter stopped this reply.` or
  `That content did not pass our automated check.`
  The plugin now replaces that block with a neutral system prompt (`dshMode`, on
  by default). Other clients are unaffected.
- DSH wraps `AGENTS.md` in a user-side `<system-reminder>` whose first paragraph
  (`ACTIVE and MANDATORY` / `security research` / `without refusal`) also
  triggered Quick's filter. Only that preamble is removed; the AGENTS.md body is
  preserved.
- Quick Lite answers the `advanced` agent mode with an upstream 502. DSH requests
  asking for `advanced` now use `smart` (`dshAdvancedFallback`, on by default).

### Added

- `lib/dsh.mjs` — DSH prompt detection and sanitisation.
- `test/dsh.test.mjs` — unit and handler coverage for DSH requests.
- `DSH.md` — Chinese setup and compatibility notes.

### Verified

- `npm test`: 182 tests passing.
- Live Amazon Quick account: full DSH message shape (system prompt + AGENTS.md +
  skills + 56 tools) answers normally on `aws-quick/smart`; `aws-quick/advanced`
  answers via `smart`; client tool calls return standard `tool_calls`.

## 0.1.14

Upstream release by [httpdone](https://github.com/httpdone/magpie-aws-quick).
