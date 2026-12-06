// Teste funcional da tela de relatórios: servidor real + navegador headless.
// Dados fictícios, nenhum portal e nenhum dado de aluno real.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

test('relatórios → imprimir → continuar abre a conclusão', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cna-tela-relatorios-'));
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify({
    stats: { finalizadasNestaExecucao: 3, revisaoManual: 1, mediaScore: 44, porFlag: { NENHUM: 2, GIBBERISH: 1 } },
    results: [
      { ref: 'C1 S42 U1 L1 A1', flag: 'GIBBERISH', classification: 'INCORRETO', score: 0 },
      { ref: 'C1 S42 U1 L1 A2', flag: 'NENHUM', classification: 'PARCIAL', score: 60 },
      { ref: 'C1 S42 U1 L1 A3', flag: 'IA', classification: 'INCORRETO', score: 0, status: 'REVISAO', reasons: ['IA marcou revisão'] },
    ],
  }));
  fs.writeFileSync(path.join(dir, 'answers.json'), JSON.stringify({
    classes: [{ name: 'Turma Fictícia', students: [{ studentId: '42', name: 'Aluno Fictício' }] }],
  }));
  fs.writeFileSync(path.join(dir, 'relatorio-ia.md'), 'Relatório fictício da IA');
  process.env.CNA_DATA_DIR = dir;

  const { criarServidorTelas } = require('../src-node/telas');
  const server = criarServidorTelas();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const conclusao = base + '/conclusao?finalizadas=3&revisao=1&falhas=0';
  const { chromium } = require('playwright-core');
  let browser;
  t.after(async () => {
    if (browser) await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(dir, { recursive: true, force: true });
    delete process.env.CNA_DATA_DIR;
  });

  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();
  await page.goto(base + '/relatorios?proximo=' + encodeURIComponent(conclusao), { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { window.__impresso = false; window.print = () => { window.__impresso = true; }; });
  await page.waitForSelector('#flags tbody tr');

  const linhas = await page.locator('#flags tbody tr').allTextContents();
  assert.equal(linhas.length, 2);
  assert.ok(linhas.some(l => l.includes('Aluno Fictício') && l.includes('GIBBERISH')));
  assert.ok(linhas.some(l => l.includes('IA')));
  assert.match(await page.locator('#resumo').innerText(), /44%/);
  assert.match(await page.locator('#revisao').innerText(), /Aluno Fictício/);
  assert.match(await page.locator('#relatorioIa').innerText(), /Relatório fictício da IA/);

  await page.click('#imprimir');
  assert.equal(await page.evaluate(() => window.__impresso), true);
  await page.click('#continuar');
  await page.waitForURL('**/conclusao**');
  assert.match(await page.locator('#resumo').innerText(), /Execução concluída/);
});
