// Converte relatorio-final.md em PDF A4 local (sem envio de dados).
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/_([^_]+)_/g, '<em>$1</em>');

function mdToHtml(md) {
  const out = [];
  let tabela = false, linha = [];
  const flushTabela = () => { if (tabela) { out.push('<table>' + linha.join('') + '</table>'); tabela = false; linha = []; } };
  for (const raw of md.split(/\r?\n/)) {
    const l = raw.trim();
    if (l.startsWith('|')) {
      const cel = l.split('|').slice(1, -1).map(c => c.trim());
      if (cel.every(c => /^:?-{2,}:?$/.test(c))) continue;
      if (!tabela) { tabela = true; linha.push('<thead><tr>' + cel.map(c => `<th>${esc(c)}</th>`).join('') + '</tr></thead><tbody>'); }
      else linha.push(`<tr>${cel.map((c, i) => `<td class="${i ? 'num' : ''}">${esc(c)}</td>`).join('')}</tr>`);
      continue;
    }
    flushTabela();
    if (!l) continue;
    if (l.startsWith('### ')) out.push(`<h3>${esc(l.slice(4))}</h3>`);
    else if (l.startsWith('## ')) out.push(`<h2>${esc(l.slice(3))}</h2>`);
    else if (l.startsWith('# ')) out.push(`<h1>${esc(l.slice(2))}</h1>`);
    else if (l.startsWith('- ')) out.push(`<li>${esc(l.slice(2))}</li>`);
    else out.push(`<p>${esc(l)}</p>`);
  }
  flushTabela();
  return out.join('\n');
}

(async () => {
  const md = fs.readFileSync(path.join(__dirname, 'relatorio-final.md'), 'utf8');
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 16mm 12mm; }
    body { font: 10px/1.45 "Segoe UI", Arial, sans-serif; color: #1b2430; }
    h1 { font-size: 21px; color: #12395e; margin: 0 0 4px; border-bottom: 3px solid #2f7bb5; padding-bottom: 8px; }
    h2 { font-size: 14px; color: #1e5a86; margin: 18px 0 8px; border-left: 4px solid #2f7bb5; padding-left: 8px; page-break-after: avoid; }
    h3 { font-size: 12px; margin: 12px 0 6px; }
    p { margin: 4px 0; }
    li { margin: 3px 0 3px 18px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0 12px; font-size: 9px; page-break-inside: avoid; }
    th { background: #e8f1f8; color: #12395e; text-align: left; padding: 5px 6px; border: 1px solid #b8cadd; }
    td { padding: 4px 6px; border: 1px solid #d6e0ea; }
    tbody tr:nth-child(even) { background: #f6f9fc; }
    td.num { text-align: center; white-space: nowrap; }
    strong { color: #8a2b2b; }
    thead { display: table-header-group; }
  </style></head><body>${mdToHtml(md)}</body></html>`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    const destino = path.join(__dirname, 'relatorio-final.pdf');
    await page.pdf({ path: destino, format: 'A4', printBackground: true, preferCSSPageSize: true });
    console.log('PDF gerado:', destino, Math.round(fs.statSync(destino).size / 1024) + ' KB');
  } finally { await browser.close(); }
})().catch(e => { console.error('ERRO:', e.message); process.exit(1); });
