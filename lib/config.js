// ============================================================
// CNA Corretor — configurações centrais
// Caminhos de arquivos e URLs usados por todos os scripts.
// ============================================================
const path = require('path');

const DIR = __dirname; // .../lib
const ROOT = path.join(DIR, '..');
// Dados gerados (coleta/retornos/relatórios) podem viver FORA da pasta de
// instalação: desinstalar não pode apagar trabalho em andamento.
const DADOS = process.env.CNA_DATA_DIR ? path.resolve(process.env.CNA_DATA_DIR) : ROOT;

const envLote = parseInt(process.env.LOTE_SIZE || '10', 10);
const LOTE_SIZE = Number.isFinite(envLote) && envLote > 0 ? Math.min(envLote, 10) : 10;

module.exports = {
  ROOT,
  // Portal do professor
  PORTAL_URL: 'https://app.cna.com.br',
  LOGIN_URL: 'https://app.cna.com.br/login',

  // Saída
  OUTPUT_DIR: path.join(DADOS, 'saida'),

  // Arquivos gerados
  ANSWERS_FILE: path.join(DADOS, 'answers.json'),
  REPORT_FILE: path.join(DADOS, 'report.json'),
  REVISAO_FILE: path.join(DADOS, 'revisao.md'),
  RELATORIO_IA_FILE: path.join(DADOS, 'relatorio-ia.md'),
  RESUMO_FILE: path.join(DADOS, 'respostas.md'),
  ALL_ANSWERS_FILE: path.join(DADOS, 'all_answers.txt'),
  DISCOVERY_DIR: path.join(DADOS, 'discovery'),

  // Browser
  CHANNEL: 'msedge', // tenta Edge primeiro (já vem instalado no Windows)
  VIEWPORT: { width: 1440, height: 900 },
  NAV_TIMEOUT: parseInt(process.env.NAV_TIMEOUT || '60000', 10),
  HEADLESS: String(process.env.HEADLESS || 'false').toLowerCase() === 'true',
  LOTE_SIZE,
  LOTES_DIR: path.join(DADOS, 'lotes'),
  RETURNS_DIR: path.join(DADOS, 'lotes', 'retornos-da-IA'),
};
