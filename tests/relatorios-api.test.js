// A tela de relatórios deve servir JSON local com nomes reais e flags.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

test('GET /api/relatorio traz stats, sinalizados com nome real e relatório da IA', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cna-relatorios-'));
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify({
    stats: { finalizadasNestaExecucao: 2, porFlag: { NENHUM: 1, GIBBERISH: 1 } },
    results: [
      { ref: 'C1 S42 U1 L1 A1', flag: 'GIBBERISH', classification: 'INCORRETO', score: 0 },
      { ref: 'C1 S42 U1 L1 A2', flag: 'NENHUM', classification: 'CORRETO', score: 90 },
      { ref: 'C1 S42 U1 L1 A3', flag: 'IA', classification: 'INCORRETO', score: 0, status: 'REVISAO', reasons: ['IA marcou revisão'] },
    ],
  }));
  fs.writeFileSync(path.join(dir, 'answers.json'), JSON.stringify({
    classes: [{ name: 'Turma A', students: [{ studentId: '42', name: 'Maria da Silva' }] }],
  }));
  fs.writeFileSync(path.join(dir, 'relatorio-ia.md'), 'Relatório do professor');
  process.env.CNA_DATA_DIR = dir;
  const { criarServidorTelas } = require('../src-node/telas');
  const server = criarServidorTelas();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  try {
    const r = await fetch(`http://127.0.0.1:${server.address().port}/api/relatorio`);
    assert.equal(r.status, 200);
    const d = await r.json();
    assert.equal(d.stats.finalizadasNestaExecucao, 2);
    assert.equal(d.sinalizados.length, 2);
    assert.ok(d.sinalizados.some(s => s.nome === 'Maria da Silva' && s.flag === 'GIBBERISH'));
    assert.ok(d.revisao.some(s => s.nome === 'Maria da Silva'));
    assert.match(d.relatorioIa, /Relatório do professor/);
  } finally {
    await new Promise(r => server.close(r));
    fs.rmSync(dir, { recursive: true, force: true });
    delete process.env.CNA_DATA_DIR;
  }
});
