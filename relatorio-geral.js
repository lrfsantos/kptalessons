// Relatório consolidado: lê os 51 retornos corrigidos + nomes reais de answers.json.
const fs = require('fs');
const path = require('path');
const ROOT = __dirname;
const answers = JSON.parse(fs.readFileSync(path.join(ROOT, 'answers.json'), 'utf8'));
const alunos = new Map();
for (const turma of answers.classes || []) for (const a of turma.students || []) alunos.set(String(a.studentId), { nome: a.name, turma: turma.name });
const dono = ref => { const m = String(ref).match(/\bS(\d+)\b/); return m ? alunos.get(m[1]) || { nome: '(sem nome)', turma: '(?)' } : { nome: '(sem nome)', turma: '(?)' }; };

const dir = path.join(ROOT, 'lotes', 'retornos-da-IA');
const atividades = [];
for (const nome of fs.readdirSync(dir).filter(n => /^lote-\d+\.md$/.test(n))) {
  const t = fs.readFileSync(path.join(dir, nome), 'utf8');
  for (const bloco of t.split(/(?=^#### Atividade:)/m)) {
    const ref = (bloco.match(/\[(C\d+ S\d+ U\d+ L\d+ A\d+)\]/) || [])[1];
    if (!ref) continue;
    const cls = (bloco.match(/\*\*Classificação:\*\*\s*(\w+)/i) || [])[1] || '';
    const sc = (bloco.match(/\*\*Score:\*\*\s*(\d+)/i) || [])[1];
    const flag = (bloco.match(/\*\*Flag:\*\*\s*(\w+)/i) || [])[1] || 'NENHUM';
    const rev = (bloco.match(/\*\*Revisão:\*\*\s*([^\n]+)/i) || [])[1] || 'NAO';
    if (cls && sc) atividades.push({ ref, classification: cls, score: Number(sc), flag, revisao: rev.trim() });
  }
}
const aplicadas = new Set(answers.appliedRefs || []);
const media = atividades.length ? Math.round(atividades.reduce((s, a) => s + a.score, 0) / atividades.length) : 0;
const flags = atividades.filter(a => a.flag !== 'NENHUM');
const revisao = atividades.filter(a => /^SIM/i.test(a.revisao));
const L = [];
L.push('# Relatório final de correção — Corretor CNA');
L.push('');
L.push(`Gerado em: ${new Date().toLocaleString('pt-BR')}`);
L.push('');
L.push('## Resumo geral');
L.push('');
L.push(`- Atividades corrigidas: ${atividades.length}`);
L.push(`- Confirmadas como aplicadas/finalizadas no portal: ${atividades.filter(a => aplicadas.has(a.ref)).length}`);
L.push(`- Média geral: ${media}%`);
L.push(`- CORRETO: ${atividades.filter(a => a.classification === 'CORRETO').length} · PARCIAL: ${atividades.filter(a => a.classification === 'PARCIAL').length} · INCORRETO: ${atividades.filter(a => a.classification === 'INCORRETO').length}`);
L.push(`- Flags: ${flags.length} (${flags.filter(a => a.flag === 'GIBBERISH').length} GIBBERISH · ${flags.filter(a => a.flag === 'IA').length} IA · ${flags.filter(a => a.flag === 'INJECAO').length} INJEÇÃO)`);
L.push(`- Em revisão manual: ${revisao.length}`);
L.push('');
L.push('## Por turma');
L.push('');
L.push('| Turma | Atividades | Média (%) | CORRETO | PARCIAL | INCORRETO |');
L.push('|---|---:|---:|---:|---:|---:|');
const turmas = new Map();
for (const a of atividades) {
  const d = dono(a.ref);
  if (!turmas.has(d.turma)) turmas.set(d.turma, []);
  turmas.get(d.turma).push(a);
}
for (const [turma, lista] of [...turmas].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))) {
  const m = Math.round(lista.reduce((s, a) => s + a.score, 0) / lista.length);
  L.push(`| ${turma} | ${lista.length} | ${m} | ${lista.filter(a => a.classification === 'CORRETO').length} | ${lista.filter(a => a.classification === 'PARCIAL').length} | ${lista.filter(a => a.classification === 'INCORRETO').length} |`);
}
L.push('');
L.push('## Por aluno (nome real)');
L.push('');
L.push('| Aluno | Turma | Atividades | Média (%) | CORRETO | PARCIAL | INCORRETO |');
L.push('|---|---|---:|---:|---:|---:|---:|');
const porAluno = new Map();
for (const a of atividades) {
  const d = dono(a.ref);
  const k = d.nome + '|' + d.turma;
  if (!porAluno.has(k)) porAluno.set(k, { ...d, lista: [] });
  porAluno.get(k).lista.push(a);
}
for (const a of [...porAluno.values()].sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'))) {
  const m = Math.round(a.lista.reduce((s, x) => s + x.score, 0) / a.lista.length);
  L.push(`| ${a.nome} | ${a.turma} | ${a.lista.length} | ${m} | ${a.lista.filter(x => x.classification === 'CORRETO').length} | ${a.lista.filter(x => x.classification === 'PARCIAL').length} | ${a.lista.filter(x => x.classification === 'INCORRETO').length} |`);
}
L.push('');
L.push('## Alunos sinalizados (GIBBERISH / IA / INJEÇÃO)');
L.push('');
if (!flags.length) L.push('_Nenhum sinalizador armado._');
for (const a of flags) {
  const d = dono(a.ref);
  L.push(`- **${d.nome}** — ${d.turma} — ${a.ref} — Flag ${a.flag} — ${a.classification}, ${a.score}%`);
}
L.push('');
L.push('## Revisão pendente');
L.push('');
if (!revisao.length) L.push('_Nenhuma — todas as atividades corrigidas e aplicadas._');
for (const a of revisao) L.push(`- ${dono(a.ref).nome} — ${dono(a.ref).turma} — ${a.ref} — Revisão: ${a.revisao}`);
L.push('');
fs.writeFileSync(path.join(ROOT, 'relatorio-final.md'), L.join('\n'), 'utf8');
console.log(`relatorio-final.md: ${atividades.length} atividades, ${aplicadas.size} refs aplicadas, média ${media}%, ${flags.length} flags, ${revisao.length} revisões`);
