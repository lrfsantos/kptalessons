// Classificação é rótulo da faixa da nota: reconciliação antes da validação.
const { test } = require('node:test');
const assert = require('node:assert');
const { coerirNota } = require('../lib/notas');
const { validateEntry } = require('../lib/guard');

const original = { question: 'Write 3 sentences.', answer: 'I went to the park.' };
const base = { pergunta: original.question, respostaLida: original.answer, feedback: 'Good work, keep going!' };

test('PARCIAL com score 45 vira INCORRETO sem revisão', () => {
  const c = coerirNota({ ...base, classification: 'PARCIAL', score: 45 });
  assert.equal(c.classification, 'INCORRETO');
  assert.equal(c.score, 45);
  assert.equal(validateEntry(c, original).review, false);
});

test('PARCIAL com score 75 vira CORRETO sem revisão', () => {
  const c = coerirNota({ ...base, classification: 'PARCIAL', score: 75 });
  assert.equal(c.classification, 'CORRETO');
  assert.equal(validateEntry(c, original).review, false);
});

test('GIBBERISH com score 30 vira INCORRETO, Score 0, sem revisão', () => {
  const c = coerirNota({ ...base, classification: 'PARCIAL', score: 30, flag: 'GIBBERISH', revisao: { sim: false } });
  assert.equal(c.classification, 'INCORRETO');
  assert.equal(c.score, 0);
  assert.equal(validateEntry(c, original).review, false);
});

test('IA e INJECAO seguem exigindo revisão mesmo com nota coerente', () => {
  for (const flag of ['IA', 'INJECAO']) {
    const c = coerirNota({ ...base, classification: 'INCORRETO', score: 0, flag, revisao: { sim: false } });
    assert.equal(validateEntry(c, original).review, true);
  }
});

test('entrada coerente não é alterada', () => {
  const e = { ...base, classification: 'PARCIAL', score: 65, flag: 'NENHUM' };
  assert.deepEqual(coerirNota(e), e);
});
