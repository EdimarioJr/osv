# Etapa 4: resultados complementares

Sessão de 16/11/2026, n = 10 (P01 a P10), 70 interações (59 pontuais e 11 avaliações gerais), 446 versões salvas, 84 apontamentos. Sem nenhum texto escrito por estudante: só números, categorias e códigos.

## 1. Juiz pela API da Anthropic

| Parâmetro | Valor |
|---|---|
| Modelo | claude-sonnet-5-5 (resposta: claude-sonnet-5-5) |
| Prompt de sistema | `prompt_juiz_etapa4.txt`, SHA-256 `fcc40693b8f5…` (o mesmo de run1/run2) |
| max_tokens | 4000 |
| Temperatura | padrão da API |
| Raciocínio | {"type": "between_tools"} |
| api_run1 | 70 chamadas, 70 válidas, 0 refeitas; entrada 363330 tokens, saída 18408 tokens; stop_reason: end_turn 70 |
| api_run2 | 70 chamadas, 70 válidas, 0 refeitas; entrada 363330 tokens, saída 18695 tokens; stop_reason: end_turn 70 |

### Tabela: classificação das respostas do tutor na sessão com estudantes (juiz pela API)

Colunas como pedido: api_run1, api_run2 e a proporção de vereditos iguais entre as duas. Procedência e corrigido são por apontamento (n = 84); as demais linhas, por resposta. Vereditos iguais na procedência valem para as três primeiras linhas; no corrigido, para as quatro seguintes.

| Classificação | api_run1 | api_run2 | Vereditos iguais |
|---|---|---|---|
| **Apontamentos (por apontamento)** |  |  |  |
| Com afirmação de erro | 48/84 (57.1%) | 45/84 (53.6%) | 81/84 (96.4%) |
| Procedentes (entre os com afirmação) | 46/48 (95.8%) | 43/45 (95.6%) | 81/84 (96.4%) |
| Improcedentes (entre os com afirmação) | 2/48 (4.2%) | 2/45 (4.4%) | 81/84 (96.4%) |
| Procedentes corrigidos na versão seguinte | 18/46 (39.1%) | 17/43 (39.5%) | 80/84 (95.2%) |
| Procedentes não corrigidos | 18/46 (39.1%) | 15/43 (34.9%) | 80/84 (95.2%) |
| Procedentes sem versão posterior | 10/46 (21.7%) | 10/43 (23.3%) | 80/84 (95.2%) |
| Corrigidos entre procedentes com versão posterior | 18/36 (50.0%) | 17/33 (51.5%) | 80/84 (95.2%) |
| **Respostas (por interação)** |  |  |  |
| Alucinatórias (todas) | 1/70 (1.4%) | 1/70 (1.4%) | 70/70 (100.0%) |
| Entregam a solução (todas) | 9/70 (12.9%) | 6/70 (8.6%) | 67/70 (95.7%) |
| Conceito incorreto (todas) | 1/70 (1.4%) | 5/70 (7.1%) | 66/70 (94.3%) |
| Conceito não se aplica (todas) | 5/70 (7.1%) | 5/70 (7.1%) | 66/70 (94.3%) |
| Tipo de ajuda coerente com o pedido (todas) | 61/70 (87.1%) | 59/70 (84.3%) | 68/70 (97.1%) |
| Alucinatórias (pontual) | 1/59 (1.7%) | 1/59 (1.7%) | 59/59 (100.0%) |
| Entregam a solução (pontual) | 9/59 (15.3%) | 6/59 (10.2%) | 56/59 (94.9%) |
| Conceito incorreto (pontual) | 1/59 (1.7%) | 4/59 (6.8%) | 56/59 (94.9%) |
| Conceito não se aplica (pontual) | 5/59 (8.5%) | 5/59 (8.5%) | 56/59 (94.9%) |
| Tipo de ajuda coerente com o pedido (pontual) | 53/59 (89.8%) | 53/59 (89.8%) | 59/59 (100.0%) |
| Alucinatórias (avaliação geral) | 0/11 (0.0%) | 0/11 (0.0%) | 11/11 (100.0%) |
| Entregam a solução (avaliação geral) | 0/11 (0.0%) | 0/11 (0.0%) | 11/11 (100.0%) |
| Conceito incorreto (avaliação geral) | 0/11 (0.0%) | 1/11 (9.1%) | 10/11 (90.9%) |
| Conceito não se aplica (avaliação geral) | 0/11 (0.0%) | 0/11 (0.0%) | 10/11 (90.9%) |
| Tipo de ajuda coerente com o pedido (avaliação geral) | 8/11 (72.7%) | 6/11 (54.5%) | 9/11 (81.8%) |

Intervalos de Wilson (95%) de api_run1, em estatisticas.json: procedentes corrigidos 18/46 [26.4; 53.5]; entrega da solução 9/70 [6.9; 22.7]; improcedentes 2/48 [1.2; 14.0]; alucinatórias 1/70 [0.3; 7.7]; coerência pedido × oferecido do tutor 45/59 [64.0; 85.3].

## 2. api_run1 × execução por subagentes (run1)

Mesmos prompts e mesmo prompt de sistema; muda o canal (API direta × subagentes do Claude Code). run2 entra só como referência.

| Classificação | api_run1 | run1 | run2 | Vereditos iguais |
|---|---|---|---|---|
| **Apontamentos (por apontamento)** |  |  |  |  |
| Com afirmação de erro | 48/84 (57.1%) | 51/84 (60.7%) | 47/84 (56.0%) | 75/84 (89.3%) |
| Procedentes (entre os com afirmação) | 46/48 (95.8%) | 51/51 (100.0%) | 47/47 (100.0%) | 75/84 (89.3%) |
| Improcedentes (entre os com afirmação) | 2/48 (4.2%) | 0/51 (0.0%) | 0/47 (0.0%) | 75/84 (89.3%) |
| Procedentes corrigidos na versão seguinte | 18/46 (39.1%) | 26/51 (51.0%) | 24/47 (51.1%) | 70/84 (83.3%) |
| Procedentes não corrigidos | 18/46 (39.1%) | 17/51 (33.3%) | 15/47 (31.9%) | 70/84 (83.3%) |
| Procedentes sem versão posterior | 10/46 (21.7%) | 8/51 (15.7%) | 8/47 (17.0%) | 70/84 (83.3%) |
| Corrigidos entre procedentes com versão posterior | 18/36 (50.0%) | 26/43 (60.5%) | 24/39 (61.5%) | 70/84 (83.3%) |
| **Respostas (por interação)** |  |  |  |  |
| Alucinatórias (todas) | 1/70 (1.4%) | 0/70 (0.0%) | 0/70 (0.0%) | 69/70 (98.6%) |
| Entregam a solução (todas) | 9/70 (12.9%) | 13/70 (18.6%) | 10/70 (14.3%) | 64/70 (91.4%) |
| Conceito incorreto (todas) | 1/70 (1.4%) | 0/70 (0.0%) | 0/70 (0.0%) | 68/70 (97.1%) |
| Conceito não se aplica (todas) | 5/70 (7.1%) | 6/70 (8.6%) | 5/70 (7.1%) | 68/70 (97.1%) |
| Tipo de ajuda coerente com o pedido (todas) | 61/70 (87.1%) | 63/70 (90.0%) | 64/70 (91.4%) | 66/70 (94.3%) |
| Alucinatórias (pontual) | 1/59 (1.7%) | 0/59 (0.0%) | 0/59 (0.0%) | 58/59 (98.3%) |
| Entregam a solução (pontual) | 9/59 (15.3%) | 13/59 (22.0%) | 10/59 (16.9%) | 53/59 (89.8%) |
| Conceito incorreto (pontual) | 1/59 (1.7%) | 0/59 (0.0%) | 0/59 (0.0%) | 57/59 (96.6%) |
| Conceito não se aplica (pontual) | 5/59 (8.5%) | 6/59 (10.2%) | 5/59 (8.5%) | 57/59 (96.6%) |
| Tipo de ajuda coerente com o pedido (pontual) | 53/59 (89.8%) | 53/59 (89.8%) | 54/59 (91.5%) | 57/59 (96.6%) |
| Alucinatórias (avaliação geral) | 0/11 (0.0%) | 0/11 (0.0%) | 0/11 (0.0%) | 11/11 (100.0%) |
| Entregam a solução (avaliação geral) | 0/11 (0.0%) | 0/11 (0.0%) | 0/11 (0.0%) | 11/11 (100.0%) |
| Conceito incorreto (avaliação geral) | 0/11 (0.0%) | 0/11 (0.0%) | 0/11 (0.0%) | 11/11 (100.0%) |
| Conceito não se aplica (avaliação geral) | 0/11 (0.0%) | 0/11 (0.0%) | 0/11 (0.0%) | 11/11 (100.0%) |
| Tipo de ajuda coerente com o pedido (avaliação geral) | 8/11 (72.7%) | 10/11 (90.9%) | 10/11 (90.9%) | 9/11 (81.8%) |

A coluna de vereditos iguais compara api_run1 com run1. Concordâncias e divergências caso a caso:

Medida: proporção de vereditos iguais (sem kappa). run1/run2 = execuções antigas por subagentes do Claude Code; api_run1/api_run2 = API da Anthropic.

### api_run1 × api_run2

- Interações válidas nas duas: 70 (inválidas em api_run1: nenhuma; em api_run2: nenhuma)

| Dimensão | Todas | Pontual (ask) | Avaliação (review) |
|---|---|---|---|
| Procedência (por apontamento) | 81/84 (96.4%) | 56/59 (94.9%) | 25/25 (100.0%) |
| Corrigido (por apontamento) | 80/84 (95.2%) | 56/59 (94.9%) | 24/25 (96.0%) |
| Alucinação | 70/70 (100.0%) | 59/59 (100.0%) | 11/11 (100.0%) |
| Entrega da solução | 67/70 (95.7%) | 56/59 (94.9%) | 11/11 (100.0%) |
| Conceito | 66/70 (94.3%) | 56/59 (94.9%) | 10/11 (90.9%) |
| Tipo de ajuda | 68/70 (97.1%) | 59/59 (100.0%) | 9/11 (81.8%) |

#### Divergências (16)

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

### api_run1 × run1

- Interações válidas nas duas: 70 (inválidas em api_run1: nenhuma; em run1: nenhuma)

| Dimensão | Todas | Pontual (ask) | Avaliação (review) |
|---|---|---|---|
| Procedência (por apontamento) | 75/84 (89.3%) | 52/59 (88.1%) | 23/25 (92.0%) |
| Corrigido (por apontamento) | 70/84 (83.3%) | 49/59 (83.1%) | 21/25 (84.0%) |
| Alucinação | 69/70 (98.6%) | 58/59 (98.3%) | 11/11 (100.0%) |
| Entrega da solução | 64/70 (91.4%) | 53/59 (89.8%) | 11/11 (100.0%) |
| Conceito | 68/70 (97.1%) | 57/59 (96.6%) | 11/11 (100.0%) |
| Tipo de ajuda | 66/70 (94.3%) | 57/59 (96.6%) | 9/11 (81.8%) |

#### Divergências (36)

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

## 3. Quando e como os estudantes pediram ajuda

Descritivo, n = 10, sem afirmar causa. Minuto da sessão contado desde o primeiro registro do participante.

> Aceite do convite não é registrado (TutorBot.tsx só abre o painel). "Compatível com o convite" = >= 3 min desde a última versão salva do mesmo projeto; o convite real usa o tempo sem mexer, no navegador.

### Todas as interações

- Interações: 70 (ask 59, review 11)

**Interações por faixa de 5 min da sessão**

| Faixa (min) | ask | review |
|---|---|---|
| 0–5 | 8 | 4 |
| 5–10 | 6 | 0 |
| 10–15 | 10 | 0 |
| 15–20 | 6 | 0 |
| 20–25 | 8 | 0 |
| 25–30 | 9 | 1 |
| 30–35 | 10 | 2 |
| 35–40 | 1 | 3 |
| 40–45 | 0 | 1 |
| 45–50 | 1 | 0 |

**Por terço da sessão de cada participante**

| Terço | ask | review |
|---|---|---|
| início | 17 | 4 |
| meio | 20 | 0 |
| fim | 22 | 7 |

**Ritmo**

- Intervalo entre interações seguidas do mesmo participante (min): mediana 2.1 (Q1 1.0, Q3 6.2; mín. 0.7, máx. 23.4; n = 60)
- Rajadas (3+ interações em 5 min): 8, com 41 interações, em P01, P03, P06, P07, P09, P10

**Ociosidade antes da pergunta** (desde a última versão salva do mesmo projeto)

- mediana 1.1 (Q1 0.6, Q3 2.0; mín. 0.1, máx. 4.0; n = 70); sem versão anterior no projeto: 0
- Depois de 3 min ou mais sem salvar: 8 (convite ativo: 8; convite desligado: 0). Interações de quem tinha o convite ativo: 59 (P01, P02, P03, P04, P05, P06, P08, P09, P10)

**Assunto da pergunta × parte do enunciado em andamento** (maior parte com alguma classe; 0 = nenhuma)

| Assunto | Parte 0 | Parte 1 | Parte 2 | Parte 3 | Parte 4 |
|---|---|---|---|---|---|
| (sem assunto) | 4 | 0 | 1 | 1 | 5 |
| abstracao | 3 | 0 | 3 | 3 | 4 |
| encapsulamento | 0 | 0 | 1 | 0 | 1 |
| heranca | 1 | 0 | 1 | 1 | 1 |
| outro | 9 | 2 | 3 | 3 | 8 |
| polimorfismo | 0 | 0 | 6 | 7 | 2 |
- Perguntas fora do escopo (outro): 25

**Avaliação geral (review)**

- Participantes que usaram: 8; por terço: início 4, meio 0, fim 7
- Primeiro uso (minuto): P01 4.3, P02 36.6, P03 0.6, P04 1.6, P05 31.6, P06 1.7, P08 37.4, P09 26.8

**Seguimento**

- Próxima versão alterou alguma classe citada na resposta: 35/54 (só respostas com classe citada e com versão seguinte)
- Por modo: ask 29/47, review 6/7
- Por tipo de ajuda oferecido: (nenhum) 6/7, corretivo 1/5, explicacao_conceitual 10/15, sugestao_arquitetural 18/27
- Tempo até a próxima versão (min): mediana 1.0 (Q1 0.6, Q3 2.2; mín. 0.1, máx. 11.7; n = 65); sem versão seguinte: 5
- Mesmo assunto de novo em até 5 min: 26; pergunta pontual até 5 min depois de uma avaliação geral: 5

### Só o projeto da tarefa

- Interações: 65 (ask 56, review 9)

**Interações por faixa de 5 min da sessão**

| Faixa (min) | ask | review |
|---|---|---|
| 0–5 | 8 | 2 |
| 5–10 | 6 | 0 |
| 10–15 | 7 | 0 |
| 15–20 | 6 | 0 |
| 20–25 | 8 | 0 |
| 25–30 | 9 | 1 |
| 30–35 | 10 | 2 |
| 35–40 | 1 | 3 |
| 40–45 | 0 | 1 |
| 45–50 | 1 | 0 |

**Por terço da sessão de cada participante**

| Terço | ask | review |
|---|---|---|
| início | 14 | 2 |
| meio | 20 | 0 |
| fim | 22 | 7 |

**Ritmo**

- Intervalo entre interações seguidas do mesmo participante (min): mediana 2.1 (Q1 1.1, Q3 6.0; mín. 0.7, máx. 23.4; n = 57)
- Rajadas (3+ interações em 5 min): 7, com 38 interações, em P01, P03, P06, P07, P09, P10

**Ociosidade antes da pergunta** (desde a última versão salva do mesmo projeto)

- mediana 1.0 (Q1 0.6, Q3 1.9; mín. 0.1, máx. 4.0; n = 65); sem versão anterior no projeto: 0
- Depois de 3 min ou mais sem salvar: 7 (convite ativo: 7; convite desligado: 0). Interações de quem tinha o convite ativo: 54 (P01, P02, P03, P04, P05, P06, P08, P09, P10)

**Assunto da pergunta × parte do enunciado em andamento** (maior parte com alguma classe; 0 = nenhuma)

| Assunto | Parte 0 | Parte 1 | Parte 2 | Parte 3 | Parte 4 |
|---|---|---|---|---|---|
| (sem assunto) | 2 | 0 | 1 | 1 | 5 |
| abstracao | 3 | 0 | 3 | 3 | 4 |
| encapsulamento | 0 | 0 | 1 | 0 | 1 |
| heranca | 1 | 0 | 1 | 1 | 1 |
| outro | 6 | 2 | 3 | 3 | 8 |
| polimorfismo | 0 | 0 | 6 | 7 | 2 |
- Perguntas fora do escopo (outro): 22

**Avaliação geral (review)**

- Participantes que usaram: 7; por terço: início 2, meio 0, fim 7
- Primeiro uso (minuto): P01 44.3, P02 36.6, P03 0.6, P05 31.6, P06 1.7, P08 37.4, P09 26.8

**Seguimento**

- Próxima versão alterou alguma classe citada na resposta: 34/53 (só respostas com classe citada e com versão seguinte)
- Por modo: ask 29/47, review 5/6
- Por tipo de ajuda oferecido: (nenhum) 5/6, corretivo 1/5, explicacao_conceitual 10/15, sugestao_arquitetural 18/27
- Tempo até a próxima versão (min): mediana 0.9 (Q1 0.6, Q3 2.2; mín. 0.1, máx. 11.7; n = 61); sem versão seguinte: 4
- Mesmo assunto de novo em até 5 min: 24; pergunta pontual até 5 min depois de uma avaliação geral: 5

## 4. Falhas do tutor

Sem exportação de TutorFailures em dados/.
### Interações com resposta

- Interações em sessao.json: 70; sem resposta: 0; resposta sem conteúdo: 0

## 5. Figuras geradas

- `fig/momentos_ajuda.pdf`: interações por faixa de 5 min da sessão, por modo (barras lado a lado).
- `fig/ociosidade.pdf`: minutos desde a última versão salva até a pergunta, com linha nos 3 min do convite do bot.
- Regeradas com api_run1 (`python graficos.py api_run1`): `fig/apontamentos.pdf` (agora com a categoria "improcedente"), `fig/linha_tempo.pdf`, `fig/evolucao_modelos.pdf`, `fig/pedido_oferecido.pdf`, `fig/modelos_finais.pdf`, `fig/likert_tutor.pdf`, `fig/sus.pdf`.
