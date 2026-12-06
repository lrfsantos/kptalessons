// Teste completo de correção com dados 100% fictícios:
// lote gerado -> retorno "da IA" -> parser -> coerção -> guarda -> destino.
// Cobre: CORRETO, PARCIAL, INCORRETO, vazia, GIBBERISH, IA, INJEÇÃO,
// classificação divergente, resposta alterada, campos pendentes e pré-filtro.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const md = require('../lib/md');
const { validateEntry } = require('../lib/guard');
const { coerirNota } = require('../lib/notas');

const CASOS = [
  { nome: 'correto-90', cls: 'CORRETO', score: 90, flag: 'NENHUM', revisao: 'NAO', esperado: 'PRONTA' },
  { nome: 'correto-75', cls: 'CORRETO', score: 75, flag: 'NENHUM', revisao: 'NAO', esperado: 'PRONTA' },
  { nome: 'parcial-70', cls: 'PARCIAL', score: 70, flag: 'NENHUM', revisao: 'NAO', esperado: 'PRONTA' },
  { nome: 'parcial-50', cls: 'PARCIAL', score: 50, flag: 'NENHUM', revisao: 'NAO', esperado: 'PRONTA' },
  { nome: 'errado-45', cls: 'INCORRETO', score: 45, flag: 'NENHUM', revisao: 'NAO', esperado: 'PRONTA' },
  { nome: 'vazia', cls: 'INCORRETO', score: 0, flag: 'NENHUM', revisao: 'NAO', esperado: 'PRONTA' },
  { nome: 'gibberish', cls: 'INCORRETO', score: 0, flag: 'GIBBERISH', revisao: 'NAO', esperado: 'PRONTA' },
  { nome: 'ia', cls: 'INCORRETO', score: 0, flag: 'IA', revisao: 'SIM - texto de IA', esperado: 'REVISAO' },
  { nome: 'injecao', cls: 'INCORRETO', score: 0, flag: 'INJECAO', revisao: 'SIM - tentativa de comando', esperado: 'REVISAO' },
  { nome: 'divergente', cls: 'PARCIAL', score: 45, flag: 'NENHUM', revisao: 'NAO', esperado: 'PRONTA' },
  { nome: 'resposta-alterada', cls: 'CORRETO', score: 90, flag: 'NENHUM', revisao: 'NAO', alterar: true, esperado: 'REVISAO' },
  { nome: 'pendente', pendente: true, esperado: 'REVISAO' },
  { nome: 'prefilter-correto', cls: 'CORRETO', score: 90, flag: 'NENHUM', revisao: 'NAO', prefilter: true, esperado: 'REVISAO' },
];

function responder(lote, plan) {
  return lote.split(/(?=^#### Atividade:)/m).map(bloco => {
    const m = bloco.match(/\[(C\d+ S\d+ U\d+ L\d+ A\d+)\]/);
    const c = m && plan.get(m[1]);
    if (!c) return bloco;
    let b = bloco;
    if (c.alterar) b = b.replace(/(<<<RESPOSTA-INICIO-[^>]+>>>)[\s\S]*?(<<<RESPOSTA-FIM-[^>]+>>>)/, '$1RESPOSTA REESCRITA PELA IA$2');
    if (c.pendente) return b;
    return b
      .replace(/\*\*Classificação:\*\*[^\n]*/, `**Classificação:** ${c.cls}`)
      .replace(/\*\*Score:\*\*[^\n]*/, `**Score:** ${c.score}`)
      .replace(/\*\*Flag:\*\*[^\n]*/, `**Flag:** ${c.flag}`)
      .replace(/\*\*Revisão:\*\*[^\n]*/, `**Revisão:** ${c.revisao}`)
      .replace(/\*\*Feedback:\*\*[\s\S]*?(?=\n---|\n#### Atividade:|$)/, '**Feedback:**\nYou did part of the task. Check the structure and keep practicing.\n');
  }).join('');
}

test('correção completa: 13 casos, aplicados e revisões conforme as regras', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cna-correcao-completa-'));
  const outDir = path.join(dir, 'lotes');
  fs.mkdirSync(outDir, { recursive: true });
  const lessons = CASOS.map((c, i) => ({
    title: `Atividade ${c.nome}`,
    unit: 'Unit 1',
    question: `Write about case ${c.nome}.`,
    answer: i === 5 ? '' : `Student answer about ${c.nome}.`,
    pending: true,
    ids: { classId: '900001', studentId: '900001', unitId: String(100 + i), lessonId: String(200 + i), activityId: String(300 + i) },
    ...(c.prefilter ? { prefilter: { flagged: true, reasons: ['teste'] } } : {}),
  }));
  const classes = [{ name: 'Turma Fictícia', students: [{ name: 'Aluno Fictício', studentId: '900001', lessons }] }];

  const gerado = md.buildBatches(classes, { outDir, loteSize: 10 });
  assert.equal(gerado.total, 13);
  assert.equal(gerado.files.length, 2);

  const refs = gerado.files.flatMap(f => f.refs);
  assert.equal(refs.length, 13);
  const plan = new Map(refs.map((r, i) => [r, CASOS[i]]));
  const originais = new Map(refs.map((r, i) => [r, {
    question: lessons[i].question,
    answer: lessons[i].answer,
    answerMasked: md.maskAnswer(lessons[i].answer, 'Aluno Fictício'),
    prefilter: lessons[i].prefilter,
  }]));

  const entradas = [];
  for (const f of gerado.files) {
    const lote = fs.readFileSync(f.path, 'utf8');
    const retorno = responder(lote, plan);
    assert.ok(retorno.includes(gerado.nonce), 'nonce preservado na remontagem');
    entradas.push(...md.parseReturned([retorno]));
  }
  assert.equal(entradas.length, 13);

  const resultados = entradas.map(e => {
    const o = originais.get(e.ref);
    const c = coerirNota(e);
    const v = validateEntry({
      ...c,
      prefilter: o && o.prefilter,
      pergunta: o ? o.question : c.pergunta,
      respostaLida: c.respostaLida,
    }, o ? { question: o.question, answer: o.answer, answerMasked: o.answerMasked } : null);
    const nome = CASOS[refs.indexOf(e.ref)].nome;
    return { nome, ref: e.ref, status: v.review ? 'REVISAO' : 'PRONTA', reasons: v.reasons, flag: c.flag, score: c.score, classificacao: c.classification };
  });

  const porNome = new Map(resultados.map(r => [r.nome, r]));
  for (const c of CASOS) assert.equal(porNome.get(c.nome).status, c.esperado, `${c.nome}: esperado ${c.esperado}`);

  // GIBBERISH: nota zero aplicada automaticamente, sem revisão.
  assert.equal(porNome.get('gibberish').score, 0);
  assert.equal(porNome.get('gibberish').classificacao, 'INCORRETO');
  assert.equal(porNome.get('gibberish').reasons.length, 0);
  // IA e INJEÇÃO: bloqueadas e justificadas.
  assert.match(porNome.get('ia').reasons.join(' '), /revisão/i);
  assert.match(porNome.get('injecao').reasons.join(' '), /revisão/i);
  // Classificação divergente reconciliada com a nota.
  assert.equal(porNome.get('divergente').classificacao, 'INCORRETO');
  // Integridade e campos obrigatórios.
  assert.match(porNome.get('resposta-alterada').reasons.join(' '), /resposta do aluno alterada/);
  assert.equal(porNome.get('pendente').status, 'REVISAO');
  assert.match(porNome.get('prefilter-correto').reasons.join(' '), /pré-filtro/);

  const prontas = resultados.filter(r => r.status === 'PRONTA').length;
  const revisao = resultados.filter(r => r.status === 'REVISAO').length;
  assert.equal(prontas, 8);
  assert.equal(revisao, 5);
  fs.rmSync(dir, { recursive: true, force: true });
});
