# Problemas encontrados no uso real (04/12/2026) — pendentes de correção

Registro para converter em issues/PRs **depois** de terminar a correção e a aplicação em produção.

## 1. Perda da coleta por desinstalação com app aberto
- Ao desinstalar 0.1.3 com o app em execução, a pasta de instalação foi removida; os dados da coleta (`answers.json`, `lotes/`) moravam dentro dela. Nada foi aplicado no portal, mas foi preciso re-coletar.
- Corrigir: gravar coleta/retornos em diretório de dados do usuário (fora da pasta de instalação) ou avisar/bloquear desinstalação com sidecar ativo.

## 2. login/coleta/painel/aplicação é uma esteira única
- Não existe modo "reutilizar coleta com novo login". Se o navegador morre no meio, a sessão morre e tudo precisa ser refeito (inclusive novo login manual).
- Corrigir: separar as etapas com estado persistente local e permitir retomar na etapa do painel sem re-coletar.

## 3. Navegador do programa é msedge e não é isolado do Edge do usuário
- `Stop-Process msedge` para preparar outro Edge matou o programa, o painel e a sessão. Corrigir: usar perfil dedicado com nome/identificador visível e isolar processos.

## 4. Descoberta e estabilidade do navegador para automação
- Edge 136+ ignora `--remote-debugging-port` no perfil padrão; é obrigatório `--user-data-dir` dedicado. A extensão browse parou de parear após auto-update 0.1.5 → 0.3.0 ("pairing isn't valid here"), exigindo revoke+re-pair.
- Corrigir: documento de setup + detecção de versão/pareamento no startup.

## 5. Layout do ChatGPT mudou
- `#prompt-textarea` virou `[contenteditable=true]` / `#ProseMirror`; não há mais `[data-message-author-role="assistant"]`. A resposta aparece como texto (`ChatGPT disse:` / `O Gemini disse`).
- Corrigir: adapters de IA com seletores versionados e testes de contrato.

## 6. IA não preserva os marcadores com nonce
- Mesmo instruindo, o ChatGPT devolve o documento sem `<<<RESPOSTA-INICIO-nonce>>>`; o parser rejeita. Solução adotada no grader: pedir só os campos por REF e remontar o documento localmente preservando marcadores/enunciado/resposta.
- Corrigir: incorporar esse fluxo (campos por REF + remontagem) ao painel oficial, com validação antes do submit.

## 7. Mensagens longas colapsadas na UI ("Mostrar mais")
- `innerText` traz só parte da resposta; é preciso clicar em "Mostrar mais" antes de extrair. Corrigir: extração por `textContent`/botão de copiar.

## 8. Limite de requisições do ChatGPT gratuito
- Após dezenas de envios em paralelo, bloqueio "Estamos fazendo uma verificação rápida... Tente novamente em 29 minutos". Gemini (Plus) foi usado para terminar.
- Corrigir: suporte multi-provedor no painel, backoff e detecção de bloqueio com aviso ao professor.

## 9. Vazamento de abas
- retries abriam uma aba nova por erro; chegou a 12 abas e ~6,8 GB de RAM. Corrigir: reaproveitar 3 abas fixas, nunca abrir aba nova em retry.

## 10. Timeout artificial da automação
- subprocesso do corretor foi morto por timeout de 10 min no meio da coleta. Corrigir: documentar execução destacada/sem limite para lotes grandes (51 lotes).

## 11. Rascunho do ChatGPT sobrescrito
- Compositor continha rascunho de outro projeto; resgatado para `%TEMP%` antes de usar. Corrigir: nunca reutilizar aba/compositor do usuário sem checar.

## 12. Auditória e versionamento
- Mudança pedagógica GIBBERISH aprovada pelo auditor via chat; release 0.1.4 publicada via API do GitHub (gh CLI ausente). Nada pendente aqui; registro só para contexto.
