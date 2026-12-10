async function carregar() {
  try {
    const r = await fetch('/api/escolha-flags');
    const d = await r.json();
    if (d.flags && d.flags.length) {
      document.getElementById('flags').querySelector('tbody').innerHTML =
        d.flags.map(f => `<tr>
          <td>${f.aluno || '(?)'}</td>
          <td>${f.turma || ''}</td>
          <td>${f.ref || ''}</td>
          <td><span class="flag-badge flag-${(f.flag || '').toLowerCase()}">${f.flag || ''}</span></td>
          <td>${f.score}</td>
          <td>${f.status}</td>
        </tr>`).join('');
    } else {
      document.getElementById('semFlags').hidden = false;
      document.getElementById('avisoEscolha').textContent = 'Nenhuma atividade com flags. Escolha uma opcao para continuar.';
      document.getElementById('avisoEscolha').hidden = false;
    }
    document.getElementById('resumo').innerHTML =
      `<div class="metrica"><strong>${d.totalFlags || 0}</strong><span>atividades com flags</span></div>
       <div class="metrica"><strong>${d.totalRevisao || 0}</strong><span>para revisao manual</span></div>
       <div class="metrica"><strong>${d.totalProntas || 0}</strong><span>prontas para aplicar</span></div>`;
  } catch (e) {
    document.getElementById('resumo').innerHTML = '<p class="erro">Nao foi possivel carregar os dados.</p>';
  }
}

async function escolher(policy) {
  try {
    await fetch('/api/escolha-flags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ policy })
    });
    window.location.href = '/continuar';
  } catch {
    document.getElementById('avisoEscolha').textContent = 'Erro ao salvar. Tente novamente.';
    document.getElementById('avisoEscolha').hidden = false;
  }
}

document.getElementById('btnAuto').addEventListener('click', () => escolher('auto'));
document.getElementById('btnRevisao').addEventListener('click', () => escolher('revisao'));
document.getElementById('cancelar').addEventListener('click', () => {
  window.location.href = '/';
});
carregar();
