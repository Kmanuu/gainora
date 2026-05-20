// @ts-check
// Daily report: lee STATUS.md + git log últimas 24h + manda email vía Resend API.
// Se ejecuta desde GitHub Actions a las 19:00 UTC (21:00 Madrid CEST).

import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const TO_EMAIL = process.env.REPORT_TO_EMAIL;
const FROM_EMAIL = process.env.REPORT_FROM_EMAIL || 'Gainora <onboarding@resend.dev>';
const REPO = process.env.GITHUB_REPOSITORY || 'Kmanuu/gainora-app';
const SERVER = process.env.GITHUB_SERVER_URL || 'https://github.com';

if (!RESEND_API_KEY) {
  console.error('Falta RESEND_API_KEY como secret.');
  process.exit(1);
}
if (!TO_EMAIL) {
  console.error('Falta REPORT_TO_EMAIL como secret.');
  process.exit(1);
}

function sh(cmd, fallback = '') {
  try {
    return execSync(cmd, { encoding: 'utf8' }).trim();
  } catch {
    return fallback;
  }
}

function readFileOrEmpty(path) {
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

const today = new Date().toISOString().slice(0, 10);

// Commits últimas 24h
const commits = sh(
  `git log --since="24 hours ago" --pretty=format:"%h|%s|%an|%cr" --no-merges`,
);
const commitsList = commits
  ? commits
      .split('\n')
      .map((line) => {
        const [hash, msg, author, date] = line.split('|');
        return `- \`${hash}\` ${msg} _(${author}, ${date})_`;
      })
      .join('\n')
  : '_Sin commits en las últimas 24h._';

const commitCount = commits ? commits.split('\n').length : 0;

// PRs abiertas de claude/*
const openClaudePRs = sh(
  `gh pr list --state open --search "head:claude/" --json number,title,headRefName,url --limit 20 2>/dev/null || echo "[]"`,
  '[]',
);
let prsBlock = '_Sin PRs abiertas en ramas `claude/*`._';
try {
  const prs = JSON.parse(openClaudePRs);
  if (prs.length > 0) {
    prsBlock = prs
      .map((p) => `- [#${p.number}](${p.url}) ${p.title} \`${p.headRefName}\``)
      .join('\n');
  }
} catch {
  /* ignore */
}

// Issues con label needs-input
const blockerIssues = sh(
  `gh issue list --state open --label "needs-input" --json number,title,url --limit 20 2>/dev/null || echo "[]"`,
  '[]',
);
let blockersBlock = '_Sin bloqueos esperando tu input._';
try {
  const issues = JSON.parse(blockerIssues);
  if (issues.length > 0) {
    blockersBlock = issues.map((i) => `- 🔴 [#${i.number}](${i.url}) ${i.title}`).join('\n');
  }
} catch {
  /* ignore */
}

// STATUS.md
const statusContent = readFileOrEmpty('STATUS.md');
const statusExcerpt =
  statusContent.length > 0
    ? statusContent.split('\n').slice(0, 40).join('\n')
    : '_STATUS.md vacío._';

const markdown = `# 📋 Informe Gainora — ${today}

## Commits últimas 24h (${commitCount})
${commitsList}

## PRs abiertas en ramas \`claude/*\`
${prsBlock}

## 🔴 Bloqueos esperando tu input
${blockersBlock}

## Snapshot de STATUS.md
\`\`\`markdown
${statusExcerpt}
\`\`\`

---

[Ver repositorio](${SERVER}/${REPO}) · [PRs](${SERVER}/${REPO}/pulls) · [Issues](${SERVER}/${REPO}/issues)
`;

// Markdown → HTML mínimo
function mdToHtml(md) {
  return md
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`)
    .replace(/^---$/gm, '<hr/>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/^(?!<)/gm, '<p>')
    .replace(/```markdown\n([\s\S]+?)```/g, '<pre><code>$1</code></pre>');
}

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:680px;margin:0 auto;padding:20px;color:#1a1a1a;line-height:1.6}
h1{font-size:22px;border-bottom:2px solid #eee;padding-bottom:8px}
h2{font-size:18px;margin-top:24px;color:#333}
code{background:#f4f4f4;padding:2px 6px;border-radius:4px;font-size:13px}
pre{background:#f4f4f4;padding:12px;border-radius:6px;overflow-x:auto;font-size:12px}
ul{padding-left:20px}
li{margin:4px 0}
a{color:#0366d6}
hr{border:none;border-top:1px solid #eee;margin:24px 0}
</style></head><body>${mdToHtml(markdown)}</body></html>`;

const res = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${RESEND_API_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    from: FROM_EMAIL,
    to: [TO_EMAIL],
    subject: `📋 Gainora — Informe ${today} (${commitCount} commits)`,
    html,
    text: markdown,
  }),
});

if (!res.ok) {
  const errText = await res.text();
  console.error(`Resend error (${res.status}): ${errText}`);
  process.exit(1);
}

const data = await res.json();
console.log(`✅ Email enviado. ID: ${data.id || 'unknown'}`);
