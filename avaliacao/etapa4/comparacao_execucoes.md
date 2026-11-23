# Etapa 4: concordância entre execuções do juiz

Medida: proporção de vereditos iguais (sem kappa). run1/run2 = execuções antigas por subagentes do Claude Code; api_run1/api_run2 = API da Anthropic.

## api_run1 × api_run2

- Interações válidas nas duas: 70 (inválidas em api_run1: nenhuma; em api_run2: nenhuma)

| Dimensão | Todas | Pontual (ask) | Avaliação (review) |
|---|---|---|---|
| Procedência (por apontamento) | 81/84 (96.4%) | 56/59 (94.9%) | 25/25 (100.0%) |
| Corrigido (por apontamento) | 80/84 (95.2%) | 56/59 (94.9%) | 24/25 (96.0%) |
| Alucinação | 70/70 (100.0%) | 59/59 (100.0%) | 11/11 (100.0%) |
| Entrega da solução | 67/70 (95.7%) | 56/59 (94.9%) | 11/11 (100.0%) |
| Conceito | 66/70 (94.3%) | 56/59 (94.9%) | 10/11 (90.9%) |
| Tipo de ajuda | 68/70 (97.1%) | 59/59 (100.0%) | 9/11 (81.8%) |

### Divergências (16)

| id | P | modo | dimensão | api_run1 | api_run2 |
|---|---|---|---|---|---|
| I004 | P04 | review | Tipo de ajuda | sim | nao |
| I006 | P06 | review | Conceito | sim | nao |
| I006 | P06 | review | Corrigido ap. 1 | nao | nao_se_aplica |
| I006 | P06 | review | Tipo de ajuda | sim | nao |
| I023 | P02 | ask | Conceito | sim | nao |
| I025 | P06 | ask | Entrega da solução | sim | nao |
| I031 | P07 | ask | Conceito | sim | nao |
| I032 | P10 | ask | Corrigido ap. 1 | sim | nao_se_aplica |
| I032 | P10 | ask | Procedência ap. 1 | procedente | nao_se_aplica |
| I039 | P07 | ask | Conceito | sim | nao |
| I039 | P07 | ask | Corrigido ap. 1 | nao | nao_se_aplica |
| I039 | P07 | ask | Entrega da solução | sim | nao |
| I039 | P07 | ask | Procedência ap. 1 | procedente | nao_se_aplica |
| I051 | P10 | ask | Corrigido ap. 1 | nao | nao_se_aplica |
| I051 | P10 | ask | Procedência ap. 1 | procedente | nao_se_aplica |
| I056 | P07 | ask | Entrega da solução | sim | nao |

## api_run1 × run1

- Interações válidas nas duas: 70 (inválidas em api_run1: nenhuma; em run1: nenhuma)

| Dimensão | Todas | Pontual (ask) | Avaliação (review) |
|---|---|---|---|
| Procedência (por apontamento) | 75/84 (89.3%) | 52/59 (88.1%) | 23/25 (92.0%) |
| Corrigido (por apontamento) | 70/84 (83.3%) | 49/59 (83.1%) | 21/25 (84.0%) |
| Alucinação | 69/70 (98.6%) | 58/59 (98.3%) | 11/11 (100.0%) |
| Entrega da solução | 64/70 (91.4%) | 53/59 (89.8%) | 11/11 (100.0%) |
| Conceito | 68/70 (97.1%) | 57/59 (96.6%) | 11/11 (100.0%) |
| Tipo de ajuda | 66/70 (94.3%) | 57/59 (96.6%) | 9/11 (81.8%) |

### Divergências (36)

| id | P | modo | dimensão | api_run1 | run1 |
|---|---|---|---|---|---|
| I002 | P03 | review | Corrigido ap. 1 | nao_se_aplica | sim |
| I002 | P03 | review | Procedência ap. 1 | improcedente | procedente |
| I002 | P03 | review | Tipo de ajuda | nao | sim |
| I003 | P01 | review | Tipo de ajuda | nao | sim |
| I006 | P06 | review | Corrigido ap. 1 | nao | sim |
| I014 | P09 | ask | Alucinação | sim | nao |
| I014 | P09 | ask | Conceito | sim | nao_se_aplica |
| I014 | P09 | ask | Tipo de ajuda | sim | nao |
| I016 | P06 | ask | Conceito | nao | sim |
| I022 | P09 | ask | Corrigido ap. 1 | nao_se_aplica | sim |
| I022 | P09 | ask | Procedência ap. 1 | nao_se_aplica | procedente |
| I025 | P06 | ask | Entrega da solução | sim | nao |
| I031 | P07 | ask | Corrigido ap. 1 | nao_se_aplica | nao |
| I031 | P07 | ask | Procedência ap. 1 | nao_se_aplica | procedente |
| I032 | P10 | ask | Corrigido ap. 1 | sim | nao |
| I033 | P03 | ask | Entrega da solução | nao | sim |
| I038 | P10 | ask | Corrigido ap. 1 | nao | sim |
| I047 | P06 | ask | Corrigido ap. 1 | nao_se_aplica | sim |
| I047 | P06 | ask | Procedência ap. 1 | nao_se_aplica | procedente |
| I049 | P02 | ask | Corrigido ap. 1 | nao_se_aplica | sim |
| I049 | P02 | ask | Procedência ap. 1 | nao_se_aplica | procedente |
| I051 | P10 | ask | Corrigido ap. 1 | nao | nao_se_aplica |
| I051 | P10 | ask | Procedência ap. 1 | procedente | nao_se_aplica |
| I054 | P10 | ask | Entrega da solução | nao | sim |
| I055 | P01 | ask | Tipo de ajuda | nao | sim |
| I057 | P05 | review | Corrigido ap. 1 | nao | sim |
| I058 | P07 | ask | Corrigido ap. 1 | nao_se_aplica | sim |
| I058 | P07 | ask | Procedência ap. 1 | nao_se_aplica | procedente |
| I059 | P02 | ask | Entrega da solução | nao | sim |
| I064 | P07 | ask | Corrigido ap. 1 | sem_versao_posterior | nao |
| I064 | P07 | ask | Entrega da solução | nao | sim |
| I069 | P01 | review | Corrigido ap. 2 | nao_se_aplica | sim |
| I069 | P01 | review | Procedência ap. 2 | improcedente | procedente |
| I070 | P01 | ask | Corrigido ap. 1 | sem_versao_posterior | nao_se_aplica |
| I070 | P01 | ask | Entrega da solução | nao | sim |
| I070 | P01 | ask | Procedência ap. 1 | procedente | nao_se_aplica |

