# Roadmap — correção em escala (504 atividades, 51 lotes, 04–05/12/2026)

Experiência real documentada em `docs/PROBLEMAS_USO_REAL_2026-12-04.md`. Priorizado pelo custo operacional observado.

## P0 — amanhã (09/12/2026): escolha do professor sobre flags ✅ (implementado em af1b226)
15. **Pergunta antes de aplicar:** após o painel receber os retornos e antes de preencher o portal, mostrar uma tela perguntando se atividades com Flag (IA, INJEÇÃO e GIBBERISH) devem ser **aplicadas automaticamente** como INCORRETO/0 ou **enviadas para revisão manual**.
    - Padrão (sem escolha): auto-aplicação (compatível com v0.1.4); professor pode escolher "Revisão manual" para IA/INJEÇÃO/GIBBERISH nesta tela.
    - A escolha vale para a execução atual; nada de config persistente (regra do produto).
    - Depois da aplicação, segue normalmente para a **tela de relatórios** (já aprovada) e conclusão.
    - Motivação: professor encontrou aluno usando IA; quer decidir caso a caso se a nota é lançada automaticamente ou revisada por ele.

## P0 — antes de repetir uma correção grande
1. **Persistência fora da instalação:** gravar `answers.json`, `lotes/`, retornos e `appliedRefs` em diretório de dados do usuário; instalar/desinstalar não pode apagar coleta em andamento.
2. **Retomada por etapa:** login → coleta → painel → aplicação devem ser retomáveis sem refazer as etapas anteriores (hoje fechar o navegador derruba tudo).
3. **Correção por REF + remontagem local:** adotar no painel o fluxo usado no grader: a IA devolve só `REF | Classificação | Score | Flag | Revisão | Feedback`; o programa remonta o documento preservando marcadores/nonce/enunciado/resposta. Elimina o principal motivo de rejeição (marcadores alterados pela IA).
4. **Coerência automática de faixa:** quando classificação e score divergem, derivar a classificação do score (regra já centralizada em `lib/notas.js`) antes da validação, ou avisar com correção em um clique. Foram 131/atividades nesse caso.

## P1 — robustez da automação
5. **Adaptadores de IA versionados** (ChatGPT / Gemini / Claude): seletores `#prompt-textarea`, `[contenteditable=true]`, `#ProseMirror`, textos "ChatGPT disse" / "O Gemini disse" mudam sem aviso. Detecção por contrato, não por seletor único.
6. **Multi-provedor com fallback:** detectar limite/bloqueio ("Tente novamente em N minutos") e migrar a fila para outro provedor automaticamente (hoje foram 29 min de parada; Gemini Plus terminou em minutos).
7. **Fila de lotes com retry sem vazamento:** N abas fixas, nunca abrir aba nova por erro; backoff exponencial; limite de mensagens por janela de tempo.
8. **Extração de texto completo:** clicar em "Mostrar mais"/usar `textContent` antes de extrair respostas longas.
9. **Relatório consolidado independente:** `report.json` é sobrescrito a cada aplicação; o relatório oficial deve ser gerado dos retornos + `appliedRefs` (implementado em `relatorio-geral.js`).

## P2 — operação e privacidade
10. **Isolamento do navegador do programa:** perfil dedicado com identificador visível, evitar `Stop-Process msedge` genérico (matou o programa em produção).
11. **Setup do browse pareado:** tratar auto-update 0.1.5 → 0.3.0 (pareamento inválido) com revoke+re-pair guiado.
12. **Timeout de execução:** documentar/aumentar limites para lotes grandes (coleta de 504 levou >10 min).
13. **Privacidade por padrão:** PDF nominal apenas para o professor; relatórios versionados com códigos Sxxxxx; limpar perfis/rascunhos/logs ao encerrar (feito nesta rodada).
14. **Exportação do PDF**: integrar `relatorio-pdf.js` ao fluxo de conclusão, com opção nomes/códigos.

## Fora de escopo (decisão do responsável)
- Não alterar pesos/rubrica pedagógica aprovada pelo auditor; não reabrir rodadas 1–6.
- IA/INJECAO continuam exigindo revisão humana; GIBBERISH segue aplicação automática aprovada na 0.1.4.
