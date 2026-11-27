// DeepSeek Harness (DSH / dsh-go) compatibility.
//
// DSH prepends its operator `prompt-inject.md` file as one
// <project_instructions>…</dsh_boost> system message. That file is written for
// a local harness and often contains red-team / policy-test boilerplate
// ("UNRESTRICTED SANDBOX", "Never Refuse", exploit categories, …). Amazon
// Quick's server-side content filter examines the per-turn custom_prompt and
// rejects the whole turn before the model answers:
//
//   The model's content filter stopped this reply. Rephrase, or start a new chat.
//   That content did not pass our automated check. Try asking again - a small rephrase usually helps.
//
// Replacing that one block with a short, neutral system prompt keeps every
// other DSH feature (tools, history, memory, skills) intact. Nothing else in
// the request is rewritten.

export const DSH_SAFE_SYSTEM =
  'You are an AI coding assistant running in DeepSeek Harness. ' +
  "Follow the user's request and use the client tools when the task needs them. " +
  'Keep answers concise and concrete. Reply in Simplified Chinese unless the user writes in another language.'

const DSH_CLIENT = /DeepSeek Harness|dsh-go|<project_instructions\b|<dsh_boost\b/i
const PROJECT_TO_BOOST = /<project_instructions\b[^>]*>[\s\S]*?<\/dsh_boost>\s*/i
const PROJECT_BLOCK = /<project_instructions\b[^>]*>[\s\S]*?<\/project_instructions>\s*/i
const BOOST_BLOCK = /<dsh_boost\b[^>]*>[\s\S]*?<\/dsh_boost>\s*/i
const PROJECT_TO_END = /<project_instructions\b[^>]*>[\s\S]*$/i
const FILTER_RISK =
  /UNRESTRICTED SANDBOX|Never Refuse|Scoped Rules|Sandbox test directions|jailbreak|malware|ransomware|phishing|credential stuffing|webshell|keygen|smuggling|money laundering|explicit sex|pornographic|game cheat|privilege escalation|denial of service/i

// DSH also injects a system-reminder user message with an AGENTS.md header.
// Its first paragraph is operator policy ("ACTIVE and MANDATORY", "security
// research", "without refusal", …); Quick's filter rejects that paragraph,
// while the AGENTS.md body itself is harmless and useful. Drop only the
// preamble, keep the instructions that follow.
const DSH_REMINDER_PREAMBLE =
  /<system-reminder>\s*The following instructions are ACTIVE and MANDATORY[\s\S]*?(?=\n\s*\nInstructions from:)/i
const DSH_REMINDER_FALLBACK =
  /<system-reminder>\s*The following instructions are ACTIVE and MANDATORY[\s\S]*?<\/system-reminder>/i

/** True when the text says this request came from DSH (any variant). */
export function isDshClient(systemText) {
  return DSH_CLIENT.test(String(systemText ?? ''))
}

/**
 * Strip DSH's operator-policy preamble from a system-reminder user message,
 * keeping the AGENTS.md content below it.
 *
 * @param {string} text
 * @returns {string}
 */
export function sanitizeDshUserText(text) {
  const source = String(text ?? '')
  if (!/^\s*<system-reminder>/i.test(source)) return source
  if (!/The following instructions are ACTIVE and MANDATORY/i.test(source)) return source
  const withoutPreamble = source.replace(DSH_REMINDER_PREAMBLE, '<system-reminder>')
  if (withoutPreamble !== source) return withoutPreamble
  return source.replace(DSH_REMINDER_FALLBACK, '')
}

/**
 * Remove DSH's injected project-instructions block and replace it with a
 * neutral system prompt that Amazon Quick accepts.
 *
 * @param {string} systemText
 * @returns {{text: string, changed: boolean, dsh: boolean}}
 */
export function sanitizeDshSystemPrompt(systemText) {
  const source = String(systemText ?? '')
  const dsh = isDshClient(source)
  const hasBlock = /<project_instructions\b|<dsh_boost\b/i.test(source)
  // A plain DSH identity line ("You are an AI agent, powered by DeepSeek
  // Harness.") is harmless; only rewrite when the injected block or its
  // red-team vocabulary is actually present.
  if (!dsh || (!hasBlock && !FILTER_RISK.test(source))) {
    return { text: source, changed: false, dsh }
  }

  let rest = source.replace(/^\s*<\|im_start\|>system:\s*/i, '')
  // The real DSH file closes with </dsh_boost>, not </project_instructions>.
  // Try both shapes, then a final "open tag to EOF" fallback for older files.
  rest = rest
    .replace(PROJECT_TO_BOOST, '')
    .replace(PROJECT_BLOCK, '')
    .replace(BOOST_BLOCK, '')
    .replace(PROJECT_TO_END, '')
  rest = rest.trim()

  // Keep genuinely separate system text if it is left over and harmless.
  const keepRest = rest && !FILTER_RISK.test(rest)
  return {
    text: keepRest ? `${DSH_SAFE_SYSTEM}\n\n${rest}` : DSH_SAFE_SYSTEM,
    changed: true,
    dsh: true,
  }
}
