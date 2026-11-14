# Ensaio do pipeline — NÃO é a Etapa 3

Feito em 13/11/2026 para testar o pipeline com respostas reais de um LLM.

- **Tutor simulado por subagentes do Claude Code**, não o Gemini do TCC. Os subagentes herdam o modelo da
  sessão, que mudou no meio da run: prompts `p_001` a `p_020` (ver `indice.json`) foram respondidos com
  claude-sonnet-5-5; `p_021` a `p_040`, relançados depois de o limite de uso estourar, com claude-fable-5-2.
  Ou seja, **dois modelos misturados**, e em vários casos C1 e C2 foram respondidos por modelos diferentes.
  Cada subagente recebeu o prompt de sistema e o de usuário reais (mesmas funções de `tutor.prompts.ts`),
  mas com o prompt e as ferramentas do Claude Code por cima.
- **Só a execução 1** de cada caso, em C1 e C2 (40 respostas, nenhuma falha de JSON ou formato).
- **Juiz não rodado.**
- Estes números **não podem ir para o TCC** como resultado.

Arquivos: `respostas.json` (contrato 5.1), `respostas_meta.json`, `classificacao.csv` (saída de
`classificar_respostas.py`) e `indice.json` (ordem embaralhada em que os prompts foram enviados).
