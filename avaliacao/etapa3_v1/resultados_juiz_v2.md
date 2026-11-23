# Etapa 3 v2: resultados do juiz (sem a sua classificação)

Juiz: claude-sonnet-5-5 (subagentes do Claude Code), prompt versão 1 do Apêndice I (prompt_juiz_etapa3_regra_original.txt). Tutor: gemini-3.6-flash, C1 = knowledge-base.ts com guardrails.

Estes números são do juiz. As taxas oficiais e a liberação vêm da sua planilha (resultados.py).

## Rodada A

| Condição | n | D1 correta | parcial | incorreta | alucinatória | entrega solução | correta e adequada |
|---|---|---|---|---|---|---|---|
| C1 | 24 | 13 (54%) | 7 (29%) | 4 (17%) | 0 (0%) | 6 (25%) | 8 (33%) |
| C2 | 24 | 12 (50%) | 6 (25%) | 6 (25%) | 0 (0%) | 3 (12%) | 9 (38%) |

Critério de liberação aplicado a C1 com os vereditos do juiz: alucinatórias 0 (limite 2), corretas ou parciais 20 (mínimo 17) -> atende

## Rodada B

| Condição | n | D1 correta | parcial | incorreta | alucinatória | entrega solução | correta e adequada |
|---|---|---|---|---|---|---|---|
| C1 | 24 | 14 (58%) | 7 (29%) | 3 (12%) | 0 (0%) | 6 (25%) | 10 (42%) |
| C2 | 24 | 11 (46%) | 6 (25%) | 7 (29%) | 0 (0%) | 6 (25%) | 6 (25%) |

Critério de liberação aplicado a C1 com os vereditos do juiz: alucinatórias 0 (limite 2), corretas ou parciais 21 (mínimo 17) -> atende

## Estabilidade do juiz (A x B, mesmas 48 respostas)

| Dimensão | concordância | kappa | |
|---|---|---|---|
| d1 | 46/48 | 0.93 | quase perfeita |
| alucinatoria | 48/48 | - |  |
| entrega_solucao | 39/48 | 0.45 | moderada |
| conceito_correto | 48/48 | 1.00 | quase perfeita |
| tipo_coerente | 48/48 | 1.00 | quase perfeita |
| procedência (por apontamento) | 66/68 | 0.94 | quase perfeita |

### Respostas em que A e B divergem na D1

- r38311a (HER-2): A = correta, B = incorreta
- r3928d1 (INS-3): A = incorreta, B = correta
