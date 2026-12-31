// Builds docs/SOUQ_AI_RULES.md from .cursor/rules + the extra rule docs every AI must read.
// Usage: npm run docs:ai-rules
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const out = path.join(root, 'docs/SOUQ_AI_RULES.md');
const rulesDir = path.join(root, '.cursor/rules');
const extra = [
  'docs/SOUQ_ANY_AI_DO_NOT_TOUCH_DONE_WORK_LIFETIME_LOCK.md',
  'docs/SOUQ_LOOK_UI_OLD_FILES_READ_FIRST.md',
  'docs/SOUQ_OWNER_FIXED_LOOK_GITLEAKS_ULTRAFAST_LIFETIME_LOCK.md',
  'docs/SOUQ_CHAT_HANDOFF_PATH_RULE.md',
  'SOUQ_POINT_WHATSAPP_SERVICE_RULES.md',
];

const stripFrontmatter = (text) => text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const ruleFiles = fs.readdirSync(rulesDir).filter((f) => f.endsWith('.mdc')).sort();
const toc = [
  ...ruleFiles.map((f) => `- \`.cursor/rules/${f}\``),
  ...extra.map((f) => `- \`${f}\``),
];

const sections = [
  '# Souq AI Rules — ONE PACK',
  '',
  '**Har AI pehle yeh file padhe:** Cursor · ChatGPT · Gemini · Antigravity · Claude · cloud agent · nayi + purani chat.',
  '',
  'Yeh pack kaam ki **saari** project rules ek jagah rakhta hai. Alag-alag `.mdc` / lock docs dhoondhne ki zaroorat nahi.',
  '',
  '## Boot (code se pehle)',
  '',
  '1. **Yeh file** (`docs/SOUQ_AI_RULES.md`) poori padho.',
  '2. Phir **NEXT** ke liye: `docs/SOUQ_EXECUTION_LOG.md` + `docs/SOUQ_BACKLOG.md`.',
  '3. Hosts / commands: `AGENTS.md`.',
  '4. Inspect → Reuse → Extend → Test. Done kaam / locked look mat chhedo.',
  '5. Deploy / GitHub push sirf Owner ask.',
  '',
  'Regenerate after a rule change: `npm run docs:ai-rules`.',
  '',
  '## Included sources',
  '',
  ...toc,
  '',
];

for (const file of ruleFiles) {
  const body = stripFrontmatter(fs.readFileSync(path.join(rulesDir, file), 'utf8'));
  sections.push('---', '', `## Rule: \`${file}\``, '', body, '');
}
for (const rel of extra) {
  sections.push('---', '', `## Doc: \`${rel}\``, '', read(rel).trim(), '');
}

fs.writeFileSync(out, sections.join('\n'));
const lines = sections.join('\n').split('\n').length;
console.log(`Wrote ${path.relative(root, out)} · ${ruleFiles.length} rules + ${extra.length} docs · ${lines} lines`);
