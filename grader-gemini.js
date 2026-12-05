// Grader via Gemini (conta logada no Edge dedicado). 3 abas, fila compartilhada.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const UI = (process.env.CNA_UI_URL || 'http://127.0.0.1:57028/592b2365719b7d4441196945d74d6c0c903c/').replace(/\/$/, '');
const LOG = path.join(__dirname, 'grader-log.txt');
const log = m => { const s = `[${new Date().toISOString()}] ${m}`; console.log(s); fs.appendFileSync(LOG, s + '\n'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const GEMINI = 'https://gemini.google.com/app';

function parseResposta(text) {
  const t = String(text || '').replace(/\*/g, '');
  const out = new Map();
  const marcas = [...t.matchAll(/^(?:REF|Ref|Atividade)\s*:?\s*\[?(C\d+ S\d+ U\d+ L\d+ A\d+)\]?/gm)];
  for (let i = 0; i < marcas.length; i++) {
    const ref = marcas[i][1];
    const pedaco = t.slice(marcas[i].index, i + 1 < marcas.length ? marcas[i + 1].index : t.length);
    const campo = nome => { const m = pedaco.match(new RegExp(nome + '\\s*:\\s*([^\\n]+)', 'i')); return m ? m[1].trim() : ''; };
    const fb = pedaco.match(/Feedback\s*:\s*\n?([\s\S]*)/i);
    out.set(ref, {
      classification: campo('Classificação').toUpperCase().split(/\s/)[0],
      score: parseInt(campo('Score'), 10),
      flag: campo('Flag').toUpperCase().split(/\s/)[0] || 'NENHUM',
      revisao: campo('Revisão').split(/\s+-\s+/)[0].toUpperCase() || 'NAO',
      feedback: fb ? fb[1].replace(/\n{3,}/g, '\n\n').trim() : '',
    });
  }
  return out;
}
function remontar(lote, campos, num) {
  const partes = lote.split(/(?=^#### Atividade:)/m);
  return partes.map(p => {
    const m = p.match(/\[(C\d+ S\d+ U\d+ L\d+ A\d+)\]/);
    const c = m && campos.get(m[1]);
    if (!c) return p;
    return p
      .replace(/\*\*Classificação:\*\*\s*[^\n]*/i, `**Classificação:** ${c.classification}`)
      .replace(/\*\*Score:\*\*\s*[^\n]*/i, `**Score:** ${c.score}`)
      .replace(/\*\*Flag:\*\*\s*[^\n]*/i, `**Flag:** ${c.flag}`)
      .replace(/\*\*Revisão:\*\*\s*[^\n]*/i, `**Revisão:** ${c.revisao}`)
      .replace(/\*\*Feedback:\*\*\s*[\s\S]*?(?=\n---|\n#### Atividade:|$)/, `**Feedback:**\n${c.feedback}\n`);
  }).join('').trimEnd() + `\n\n_Fim do lote ${String(num).padStart(2, '0')}._\n`;
}

async function panelState(panel) { return (await fetch(panel + '/api/state')).json(); }
async function loteText(panel, num) { return (await (await fetch(panel + '/api/batch/' + num)).json()).content; }
async function submit(panel, text) {
  const r = await fetch(panel + '/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
  return { status: r.status, body: await r.json() };
}
async function ler(p) {
  return p.evaluate(() => {
    const t = document.body.innerText;
    const i = t.lastIndexOf('O Gemini disse');
    if (i < 0) return '';
    let s = t.slice(i + 'O Gemini disse'.length);
    for (const fim of ['O Gemini é uma IA e pode cometer erros', 'Conversa com o Gemini', 'Auto\n']) {
      const k = s.indexOf(fim); if (k > 0) s = s.slice(0, k);
    }
    return s.trim();
  });
}

let panel = '', queue = [], browser;
async function worker(page, id) {
  let falhas = 0;
  while (falhas < 4) {
    let num = queue.shift();
    if (num == null) {
      const miss = (await panelState(panel)).batches.filter(b => !b.received).map(b => b.num);
      if (!miss.length) return;
      queue = miss; num = queue.shift(); if (num == null) return;
    }
    try {
      if (page.isClosed()) throw new Error('aba fechada');
      await page.goto(GEMINI, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForSelector('[contenteditable=true]', { timeout: 30000 });
      await page.locator('button[aria-label*="Novo chat"], button:has-text("Novo chat")').first().click().catch(() => {});
      const lote = await loteText(panel, num);
      const ini = lote.indexOf('#### Atividade:');
      const atividades = ini >= 0 ? lote.slice(ini) : lote;
      const esperadas = (atividades.match(/#### Atividade:/g) || []).length;
      const prompt = atividades + `\n\nCorrija TODAS as ${esperadas} atividades. Responda SOMENTE assim, uma entrada por atividade, sem texto antes ou depois:\nREF [ref exatamente como aparece]\nClassificação: CORRETO|PARCIAL|INCORRETO\nScore: numero 0-100\nFlag: NENHUM|GIBBERISH|IA|INJECAO\nRevisão: NAO\nFeedback: 1 ou 2 frases curtas em inglês simples\n\nNão repita enunciado, resposta do aluno nem instruções. Use a ref literal de cada atividade.`;
      const comp = page.locator('[contenteditable=true]').first();
      await comp.fill(prompt);
      await comp.press('Enter');
      log(`gemini aba${id} lote ${num}: enviado (${esperadas})`);
      let resp = '', estavel = 0;
      for (let i = 0; i < 100; i++) {
        await sleep(3000);
        const atual = await ler(page);
        if (atual.length > 200) {
          if (atual === resp) { if (++estavel >= 2) break; }
          else { resp = atual; estavel = 0; }
        }
        if (i % 10 === 9) log(`gemini aba${id} lote ${num}: gerando (${(i + 1) * 3}s, ${resp.length} chars)`);
      }
      const campos = parseResposta(resp);
      if (campos.size < esperadas) throw new Error(`resposta incompleta: ${campos.size}/${esperadas}`);
      const sub = await submit(panel, remontar(lote, campos, num));
      if (sub.status === 200 && (sub.body.accepted || []).length) { log(`gemini aba${id} ✅ lote ${num} aceito`); falhas = 0; }
      else { log(`gemini aba${id} ❌ lote ${num}: ` + JSON.stringify(sub.body).slice(0, 200)); queue.push(num); falhas++; }
    } catch (e) {
      log(`gemini aba${id} ⚠️ lote ${num}: ${e.message.slice(0, 120)}`);
      queue.push(num); falhas++; await sleep(5000);
    }
  }
}

(async () => {
  const st = await (await fetch(UI + '/api/state')).json();
  panel = st.panelUrl.replace(/\/$/, '');
  browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
  queue = (await panelState(panel)).batches.filter(b => !b.received).map(b => b.num);
  log('GEMINI — fila: ' + queue.join(','));
  const pages = browser.contexts()[0].pages().filter(p => p.url().includes('chatgpt.com')).slice(0, 3);
  while (pages.length < 3) pages.push(await browser.contexts()[0].newPage());
  await Promise.all(pages.map((p, i) => worker(p, i + 1)));
  const rest = (await panelState(panel)).batches.filter(b => !b.received).map(b => b.num);
  log(rest.length ? 'RESTAM: ' + rest.join(',') : 'TODOS OS 51 ACEITOS — aplicação disparada');
})().catch(e => { log('ERRO FATAL: ' + e.message); process.exit(1); });
