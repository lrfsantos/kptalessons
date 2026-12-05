// Fecha abas extras do Edge dedicado, mantendo no máximo 3 do ChatGPT.
const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const pages = b.contexts()[0].pages();
  const chat = pages.filter(p => p.url().includes('chatgpt.com'));
  let n = 0;
  for (const p of pages) {
    if (!p.url().includes('chatgpt.com') || chat.indexOf(p) >= 3) { await p.close(); n++; }
  }
  console.log('fechadas:', n, '| restantes:', b.contexts()[0].pages().length);
  process.exit(0);
})().catch(e => { console.log('ERRO:', e.message); process.exit(1); });
