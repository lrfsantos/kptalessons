// Tela de relatórios: dados locais da API do sidecar, renderizados como texto
// (nunca innerHTML) para não interpretar conteúdo enviado pelo aluno.
const $ = id => document.getElementById(id);
const add = (pai, tag, texto) => { const el = document.createElement(tag); el.textContent = texto; pai.appendChild(el); return el; };
const celula = (tr, texto) => add(tr, 'td', texto);

function resumo(stats) {
  const box = $('resumo');
  const itens = [
    ['Atividades aplicadas', stats.finalizadasNestaExecucao ?? '—'],
    ['Já corrigidas no portal', stats.jaCorrigidasNoPortal ?? '—'],
    ['Para revisão manual', stats.revisaoManual ?? '—'],
    ['Falhas de finalização', stats.falhasFinalizacao ?? '—'],
    ['Média geral', stats.mediaScore != null ? stats.mediaScore + '%' : '—'],
  ];
  for (const [rotulo, valor] of itens) {
    const d = add(box, 'div', '');
    d.className = 'metrica';
    add(d, 'strong', String(valor));
    add(d, 'span', rotulo);
  }
  const porFlag = stats.porFlag || {};
  if (Object.keys(porFlag).length) add(box, 'p', 'Flags: ' + Object.entries(porFlag).map(([k, v]) => `${k}=${v}`).join(' · '));
}

(async () => {
  try {
    const r = await fetch('/api/relatorio', { cache: 'no-store' });
    const d = await r.json();
    resumo(d.stats || {});
    const tbody = $('flags').querySelector('tbody');
    for (const f of d.sinalizados || []) {
      const tr = document.createElement('tr');
      celula(tr, f.nome); celula(tr, f.turma); celula(tr, f.ref);
      celula(tr, f.flag); celula(tr, f.score + '%');
      tbody.appendChild(tr);
    }
    $('semFlags').hidden = !!(d.sinalizados || []).length;
    $('flags').hidden = !(d.sinalizados || []).length;
    for (const r of d.revisao || []) add($('revisao'), 'li', `${r.nome} — ${r.turma} — ${r.ref}: ${(r.motivos || []).join('; ')}`);
    $('semRevisao').hidden = !!(d.revisao || []).length;
    if (d.relatorioIa) { $('relatorioIa').textContent = d.relatorioIa; $('blocoIa').hidden = false; }
  } catch (e) {
    add($('resumo'), 'p', 'Não foi possível carregar os relatórios. As notas já aplicadas permanecem no portal.');
  }
})();

$('imprimir').addEventListener('click', () => window.print());
$('continuar').addEventListener('click', () => {
  const proximo = new URLSearchParams(location.search).get('proximo') || '';
  // Aceita só a própria origem local: nunca navegar para URL externa.
  if (/^http:\/\/127\.0\.0\.1:\d+\//.test(proximo) && new URL(proximo).origin === location.origin) location.href = proximo;
});
