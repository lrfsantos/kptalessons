// Corrige incoerências mecânicas nos retornos e reaplica só o que faltou.
// Abre o navegador, espera login manual do professor e chama o executor.
const fs = require('fs');
const path = require('path');
const CFG = require('./lib/config');
const { expectedClassification } = require('./lib/notas');
const { launch } = require('./lib/browser');
const { performLogin } = require('./login');
const { applyAcceptedCorrections } = require('./executor');

const LOG = path.join(__dirname, 'reapply-log.txt');
const log = m => { const s = `[${new Date().toISOString()}] ${m}`; console.log(s); fs.appendFileSync(LOG, s + '\n'); };

function corrigirArquivos() {
  const dir = CFG.RETURNS_DIR;
  let fix = 0;
  for (const nome of fs.readdirSync(dir).filter(n => /^lote-\d+\.md$/.test(n))) {
    const p = path.join(dir, nome);
    let t = fs.readFileSync(p, 'utf8');
    const novo = t.split(/(?=^#### Atividade:)/m).map(bloco => {
      const sc = bloco.match(/\*\*Score:\*\*\s*(\d+)/i);
      const flag = (bloco.match(/\*\*Flag:\*\*\s*(\w+)/i) || [])[1] || 'NENHUM';
      const cls = (bloco.match(/\*\*Classificação:\*\*\s*(\w+)/i) || [])[1] || '';
      if (!sc) return bloco;
      let score = Number(sc[1]);
      let clas = cls;
      let revisao = null;
      if (flag === 'GIBBERISH' && score !== 0) { score = 0; clas = 'INCORRETO'; revisao = 'NAO'; }
      const esperado = expectedClassification(score);
      if (clas !== esperado) clas = esperado;
      if (clas === cls && score === Number(sc[1]) && !revisao) return bloco;
      fix++;
      let b = bloco
        .replace(/\*\*Classificação:\*\*\s*[^\n]*/i, `**Classificação:** ${clas}`)
        .replace(/\*\*Score:\*\*\s*[^\n]*/i, `**Score:** ${score}`)
        .replace(/\*\*Flag:\*\*\s*[^\n]*/i, `**Flag:** ${flag}`);
      if (revisao) b = b.replace(/\*\*Revisão:\*\*\s*[^\n]*/i, `**Revisão:** ${revisao}`);
      return b;
    }).join('');
    if (novo !== t) fs.writeFileSync(p, novo, 'utf8');
  }
  log(`corrigidas ${fix} atividade(s) nos retornos`);
}

(async () => {
  corrigirArquivos();
  const data = JSON.parse(fs.readFileSync(CFG.ANSWERS_FILE, 'utf8'));
  const files = fs.readdirSync(CFG.RETURNS_DIR).filter(n => /^lote-\d+\.md$/.test(n)).map(n => path.join(CFG.RETURNS_DIR, n));
  const { browser, page } = await launch({ fresh: true, headless: false });
  try {
    await performLogin({ page, onStatus: (ev) => log('login: ' + ev) });
    log('login confirmado — aplicando pendências');
    const { stats } = await applyAcceptedCorrections({ page, files, data });
    log(`aplicadas ${stats.finalizadasNestaExecucao}; já aplicadas ${stats.jaAplicadasAntes}; revisão ${stats.revisaoManual}`);
  } finally {
    await browser.close();
  }
})().catch(e => { log('ERRO FATAL: ' + e.message); process.exit(1); });
