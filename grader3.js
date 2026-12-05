// Grader final (3 abas): o ChatGPT devolve só os campos por REF;
// o documento é remontado localmente preservando marcadores/nonces.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const UI = (process.env.CNA_UI_URL || 'http://127.0.0.1:57028/592b2365719b7d4441196945d74d6c0c903c/').replace(/\/$/, '');
const LOG = path.join(__dirname, 'grader-log.txt');
const log = m => { const s = `[${new Date().toISOString()}] ${m}`; console.log(s); try { fs.appendFileSync(LOG, s + '\n'); } catch {} };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const REF_RE = /\[(C\d+ S\d+ U\d+ L\d+ A\d+)\]/;
async function uiState() { return (await fetch(UI + '/api/state')).json(); }
async function panelState(panel) { return (await fetch(panel + '/api/state')).json(); }
async function loteText(panel, num) { return (await (await fetch(panel + '/api/batch/' + num)).json()).content; }
async function submit(panel, text) {
  const r = await fetch(panel + '/api/submit', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  return { status: r.status, body: await r.json() };
}
function limpar(s) { return String(s || '').replace(/\*\*/g, '').trim(); }

function parseResposta(text) {
  const t = String(text || '').replace(/\*/g, '');
  const out = new Map();
  const marcas = [...t.matchAll(/^(?:REF|Ref|Atividade)\s*:?\s*\[?(C\d+ S\d+ U\d+ L\d+ A\d+)\]?/gm)];
  for (let i = 0; i < marcas.length; i++) {
    const ref = marcas[i][1];
    const pedaco = t.slice(marcas[i].index, i + 1 < marcas.length ? marcas[i + 1].index : t.length);
    const campo = nome => {
      const m = pedaco.match(new RegExp(nome + '\\s*:\\s*([^\\n]+)', 'i'));
      return m ? limpar(m[1]) : '';
    };
    const fb = pedaco.match(/Feedback\s*:\s*\n?([\s\S]*)/i);
    out.set(ref, {
      classification: campo('Classificação').toUpperCase().split(/\s/)[0],
      score: parseInt(campo('Score'), 10),
      flag: campo('Flag').toUpperCase().split(/\s/)[0],
      revisao: campo('Revisão').split(/\s+-\s+/)[0].toUpperCase(),
      feedback: fb ? limpar(fb[1]).replace(/\n{3,}/g, '\n\n').trim() : '',
    });
  }
  return out;
}

function remontar(original, campos, num) {
  const partes = original.split(/(?=^#### Atividade:)/m);
  const dados = partes.map((p, i) => {
    const m = p.match(REF_RE);
    if (!m) return p;
    const c = campos.get(m[1]);
    if (!c) return p;
    return p
      .replace(/\*\*Classificação:\*\*\s*[^\n]*/i, `**Classificação:** ${c.classification}`)
      .replace(/\*\*Score:\*\*\s*[^\n]*/i, `**Score:** ${c.score}`)
      .replace(/\*\*Flag:\*\*\s*[^\n]*/i, `**Flag:** ${c.flag}`)
      .replace(/\*\*Revisão:\*\*\s*[^\n]*/i, `**Revisão:** ${c.revisao}`)
      .replace(/\*\*Feedback:\*\*\s*[\s\S]*?(?=\n---|\n#### Atividade:|$)/, `**Feedback:**\n${c.feedback}\n`);
  });
  return dados.join('').trimEnd() + `\n\n_Fim do lote ${String(num).padStart(2, '0')}._\n`;
}

let queue = [], panel = '', browser;
async function openTab() {
  const p = await browser.contexts()[0].newPage();
  await p.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForSelector('[contenteditable=true]', { timeout: 40000 });
  await p.evaluate(() => { document.title = 'CNA GRADER - NAO FECHAR'; });
  return p;
}
async function lerResposta(p) {
  return p.evaluate(() => {
    const t = document.querySelector('main')?.innerText || '';
    const k = t.lastIndexOf('ChatGPT disse:');
    if (k < 0) return '';
    let s = t.slice(k + 'ChatGPT disse:'.length);
    const cortes = ['O ChatGPT pode cometer erros', 'Resposta mais recente', 'Experimente o Plus grátis'];
    for (const c of cortes) { const i = s.indexOf(c); if (i > 0) s = s.slice(0, i); }
    return s.trim();
  });
}

async function worker(page, id) {
  let falhas = 0;
  while (falhas < 4) {
    let num = queue.shift();
    if (num == null) {
      const miss = (await panelState(panel)).batches.filter(b => !b.received).map(b => b.num);
      if (!miss.length) return;
      queue = miss; num = queue.shift();
      if (num == null) return;
    }
    try {
      if (page.isClosed()) page = await openTab();
      await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForSelector('[contenteditable=true]', { timeout: 40000 });
      const lote = await loteText(panel, num);
      const ini = lote.indexOf('#### Atividade:');
      const atividades = ini >= 0 ? lote.slice(ini) : lote;
      const esperadas = (atividades.match(/#### Atividade:/g) || []).length;
      const prompt = atividades + `\n\nCorrija TODAS as ${esperadas} atividades. Responda SOMENTE assim, uma entrada por atividade, sem texto antes ou depois:\nREF [ref exatamente como aparece]\nClassificação: CORRETO|PARCIAL|INCORRETO\nScore: numero 0-100\nFlag: NENHUM|GIBBERISH|IA|INJECAO\nRevisão: NAO\nFeedback: 1 ou 2 frases curtas em inglês simples\n\nNão repita enunciado, resposta do aluno nem instruções. Use a ref literal de cada atividade.`;
      const comp = page.locator('[contenteditable=true]').first();
      await comp.fill(prompt);
      await comp.press('Enter');
      log(`aba${id} lote ${num}: enviado (${esperadas} atividades)`);
      let resp = '', estavel = 0;
      for (let i = 0; i < 200; i++) {
        await sleep(3000);
        const stop = await page.locator('[data-testid="stop-button"]').count();
        const atual = await lerResposta(page);
        if (!stop && atual.length > 200) {
          if (atual === resp) { if (++estavel >= 2) break; }
          else { resp = atual; estavel = 0; }
        }
        if (i % 20 === 19) log(`aba${id} lote ${num}: gerando (${(i + 1) * 3}s, ${resp.length} chars)`);
      }
      const campos = parseResposta(resp);
      if (campos.size < esperadas) throw new Error(`resposta incompleta: ${campos.size}/${esperadas} refs`);
      const doc = remontar(lote, campos, num);
      const sub = await submit(panel, doc);
      if (sub.status === 200 && (sub.body.accepted || []).length) {
        log(`aba${id} ✅ lote ${num} aceito (${campos.size} atividades)`); falhas = 0;
      } else {
        log(`aba${id} ❌ lote ${num}: ` + JSON.stringify(sub.body).slice(0, 250));
        queue.push(num); falhas++; await sleep(10000);
      }
    } catch (e) {
      log(`aba${id} ⚠️ lote ${num}: ${e.message}`);
      queue.push(num); falhas++; await sleep(10000);
      // não abre aba nova aqui: reutiliza a mesma aba na próxima tentativa
    }
  }
}

(async () => {
  const st = await uiState();
  panel = st.panelUrl.replace(/\/$/, '');
  browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
  queue = (await panelState(panel)).batches.filter(b => !b.received).map(b => b.num);
  log(`fila: ${queue.length} lotes, 3 abas`);
  const n = Math.max(1, Number(process.env.CNA_GRADERS || 3));
  const pages = browser.contexts()[0].pages().filter(p => p.url().includes('chatgpt.com')).slice(0, n);
  while (pages.length < n) pages.push(await openTab());
  log(`retomando: ${queue.length} lotes em ${n} aba(s)`);
  await Promise.all(pages.map((p, i) => worker(p, i + 1)));
  const rest = (await panelState(panel)).batches.filter(b => !b.received).map(b => b.num);
  log(rest.length ? `RESTAM ${rest.length}: ${rest.join(',')}` : 'TODOS OS LOTES ACEITOS — aplicação disparada');
})().catch(e => { log('ERRO FATAL: ' + e.message); process.exit(1); });
