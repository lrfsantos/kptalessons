// ============================================================
// CNA Corretor — POLÍTICA CENTRAL DE NOTAS (única fonte de verdade)
//
// Limites CORRETO/PARCIAL/INCORRETO usados por lib/guard.js (coerência
// classificação x score) e refletidos no prompt da IA em
// instrucoes_correcao.md. Alterar aqui exige espelhar no prompt.
// ============================================================

// CORRETO: 75–100 · PARCIAL: 50–74 · INCORRETO: 0–49
function expectedClassification(score) {
  const sc = Number(score);
  if (Number.isNaN(sc)) return null;
  if (sc >= 75) return 'CORRETO';
  if (sc >= 50) return 'PARCIAL';
  return 'INCORRETO';
}

// A classificação é um rótulo da faixa da nota (regra do INJECT): reconcilia
// quando a IA devolve classificação e score divergentes, e aplica Score 0 a
// qualquer flag. Evita revisão manual por inconsistência mecânica.
function coerirNota(entry) {
  const c = { ...entry };
  const sc = Number(c.score);
  if (!Number.isFinite(sc)) return c;
  if (c.flag && c.flag !== 'NENHUM') {
    c.score = 0;
    c.classification = 'INCORRETO';
  } else {
    c.classification = expectedClassification(sc) || c.classification;
  }
  return c;
}

module.exports = { expectedClassification, coerirNota };
