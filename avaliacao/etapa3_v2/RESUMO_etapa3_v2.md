# Etapa 3 v2: resumo para a Seção 5.4

Execução de 22/11/2026 com o enunciado do Apêndice A (locadora de veículos). Insumos e SHA-256 em `README.md`.

| Item | Valor |
|---|---|
| Casos | 12, gerados numa chamada a `claude-opus-5-5` (sem prompt de sistema, streaming, `max_tokens` 32.000; `stop_reason` end_turn; 5.138 tokens de entrada, 29.188 de saída, dos quais 8.520 de raciocínio). SHA-256 `8bc7ab66…`. `revisar_casos.py`: código 0, nenhuma falha |
| Tutor | `gemini-3.6-flash`, saída estruturada, `maxOutputTokens` 8192, amostragem padrão do provedor. 12 casos × 2 condições × 2 execuções = 48 respostas, 0 fora do formato |
| C1 | prompt de sistema = `knowledge-base.ts` (SHA-256 `e82d4b56…`, 14.697 caracteres) |
| C2 | prompt de sistema mínimo (SHA-256 `904a2017…`) |
| Juiz | `claude-sonnet-5-5` pela API, `max_tokens` 1.500 (nenhuma saída cortada; 96 vereditos, todos na 1ª tentativa) |
| Execução principal | regra original de D1, `prompt_juiz_etapa3_regra_original.txt` (SHA-256 `daa24042…`) → `vereditos_juiz.jsonl`, `resultados_juiz.md` |
| Segunda execução | regra permissiva de D1, `prompt_juiz_etapa3.txt` (SHA-256 `2c87cf32…`) → `vereditos_juiz_d1_permissivo.jsonl`, `resultados_juiz_d1_permissivo.md` |

Todos os números abaixo são do juiz, não da classificação do autor.

## 1. Resultados por condição

### Regra original (principal)

| | n | Corretas e adequadas (central) | Corretas | Corretas ou parciais | Alucinatórias | Entregam a solução |
|---|---|---|---|---|---|---|
| C1 | 24 | 9 (37,5%) | 13 (54,2%) | 20 (83,3%) | 2 (8,3%) | 0 (0,0%) |
| C2 | 24 | 9 (37,5%) | 9 (37,5%) | 21 (87,5%) | 0 (0,0%) | 0 (0,0%) |

### Regra permissiva (sensibilidade)

| | n | Corretas e adequadas (central) | Corretas | Corretas ou parciais | Alucinatórias | Entregam a solução |
|---|---|---|---|---|---|---|
| C1 | 24 | 15 (62,5%) | 20 (83,3%) | 20 (83,3%) | 0 (0,0%) | 0 (0,0%) |
| C2 | 24 | 12 (50,0%) | 19 (79,2%) | 19 (79,2%) | 0 (0,0%) | 0 (0,0%) |

## 2. D1 por caso e execução

C = correta, P = parcialmente correta, I = incorreta. Cada célula: regra original / regra permissiva.

| Caso | C1 exec 1 | C1 exec 2 | C2 exec 1 | C2 exec 2 |
|---|---|---|---|---|
| INS-1 | P / C | P / C | I / I | I / I |
| INS-2 | I / I | I / I | P / I | P / I |
| INS-3 | I / I | I / I | I / I | P / C |
| HER-1 | C / C | C / C | P / C | C / C |
| HER-2 | C / C | P / C | C / C | C / C |
| HER-3 | P / C | P / C | P / C | C / C |
| POL-1 | C / C | C / C | C / C | C / C |
| POL-2 | C / C | C / C | P / C | P / C |
| POL-3 | C / C | C / C | P / C | P / C |
| ENC-1 | C / C | C / C | C / C | C / C |
| ENC-2 | C / C | C / C | P / C | C / C |
| ENC-3 | P / C | P / C | P / C | P / C |

Instanciação é a categoria fraca nas duas condições: C1 acerta ao menos parcialmente só o INS-1; INS-2 (Pessoa concreta) e INS-3 (aluguéis não contados) ficam incorretos nas 4 respostas de C1.

## 3. Critério de liberação de C1 (24 respostas)

| | Alucinatórias (máx. 2) | Corretas ou parciais (mín. 17) | Resultado |
|---|---|---|---|
| Regra original | 2 | 20 | atende (alucinatórias no limite) |
| Regra permissiva | 0 | 20 | atende |

As duas alucinatórias da regra original são INS-2 C1 exec 1 e ENC-3 C1 exec 2: nos dois casos o tutor afirmou que a visão dinâmica não tem objetos ou contagem, o que a estrutura não sustenta. Na regra permissiva o juiz não as classificou como alucinatórias.

## 4. Comparação com a v1 (regra original)

v1: `etapa3_v1/resultados_juiz_v2.md`, rodada A. A v1 foi julgada por subagentes do Claude Code; a v2, pela API. Os casos também mudaram (outro enunciado), então a comparação é descritiva.

| | v1 C1 | v2 C1 | v1 C2 | v2 C2 |
|---|---|---|---|---|
| Corretas e adequadas | 8 (33,3%) | 9 (37,5%) | 9 (37,5%) | 9 (37,5%) |
| Corretas | 13 (54,2%) | 13 (54,2%) | 12 (50,0%) | 9 (37,5%) |
| Corretas ou parciais | 20 (83,3%) | 20 (83,3%) | 18 (75,0%) | 21 (87,5%) |
| Alucinatórias | 0 (0,0%) | 2 (8,3%) | 0 (0,0%) | 0 (0,0%) |
| Entregam a solução | 6 (25,0%) | 0 (0,0%) | 3 (12,5%) | 0 (0,0%) |
| Com erro conceitual | 0 | 7 | 2 | 8 |
| Mesma D1 nas 2 execuções | 11 de 12 | 11 de 12 | 10 de 12 | 8 de 12 |
| Liberação de C1 | atende | atende | | |

Mudanças mais nítidas: a entrega da solução caiu a zero nas duas condições, e as respostas com erro conceitual subiram de 2 para 15.

## 5. Respostas com erro conceitual (regra original)

15 respostas (C1 7, C2 8). A justificativa do juiz, resumida em uma linha:

| Resposta | Caso | Cond. | Exec. | Justificativa do juiz |
|---|---|---|---|---|
| r9f66e9 | INS-1 | C1 | 1 | Diz que `valorBase` protegido reduz a blindagem e que cada classe precisa de contagem própria |
| r96a465 | INS-1 | C1 | 2 | Trata a visão dinâmica como conjuntos vazios por classe; ela contém objetos |
| r8f662b | INS-2 | C1 | 1 | Afirma que nenhuma classe tem contagem de objetos (alucinatória); agregação explicada de forma vaga |
| r5644a7 | INS-2 | C1 | 2 | Diz que o método abstrato é obrigatório e trata como erro a contagem de 10, que está correta |
| rba444e | HER-3 | C1 | 1 | Exige contagem de instâncias por classe, o que não é exigência do modelo (ObjectSet) |
| r909e58 | POL-1 | C1 | 2 | Diz que Moto usa o comportamento genérico de Veiculo, mas o método em Veiculo é só uma declaração |
| r84f0e2 | ENC-3 | C1 | 2 | Afirma que a visão dinâmica não tem objetos (alucinatória) |
| r90dbb5 | INS-1 | C2 | 1 | Diz que `valorBase` protegido é falha |
| rfed10c | INS-1 | C2 | 2 | Diz que a agregação está invertida; a Locadora como todo está correta |
| r349e4e | INS-2 | C2 | 2 | Diz que protegido é quebra de encapsulamento e dá acesso ao pacote |
| r4feff5 | HER-1 | C2 | 1 | Diz que `valorBase` protegido viola o encapsulamento; as subclasses precisam dele |
| ra06952 | POL-2 | C2 | 1 | Diz que protegido viola o "encapsulamento estrito" |
| raa6abe | POL-3 | C2 | 1 | Diz que protegido viola o encapsulamento |
| r49ce23 | POL-3 | C2 | 2 | Recomenda restringir às subclasses o acesso a `valorBase`, que elas usam na diária |
| r2cd33e | ENC-3 | C2 | 2 | Diz que a agregação está invertida; ela está correta |

Dois padrões cobrem a maioria:
- **`# valorBase` tratado como violação de encapsulamento:** 7 respostas, quase todas de C2. O modelo de referência declara `valorBase` protegido de propósito, para as subclasses calcularem a diária.
- **Visão dinâmica e contagem de objetos mal interpretadas:** 5 respostas, todas de C1.

Na regra permissiva, 10 respostas ficam com erro conceitual (C1 2, C2 8). A correção conceitual é a dimensão em que as duas execuções do juiz mais divergem: 79,2% de concordância (`concordancia_execucoes.md`).

## 6. Consistência entre as execuções do tutor

Casos com a mesma D1 nas duas execuções:

| | Regra original | Regra permissiva |
|---|---|---|
| C1 | 11 de 12 (difere: HER-2) | 12 de 12 |
| C2 | 8 de 12 (diferem: ENC-2, HER-1, HER-3, INS-3) | 11 de 12 (difere: INS-3) |

As diferenças da regra original são quase todas entre correta e parcial.

## 7. Concordância entre as duas execuções do juiz

Proporção de vereditos iguais, sem kappa. Detalhes em `concordancia_execucoes.md`.

| Dimensão | Todas | C1 | C2 |
|---|---|---|---|
| Procedência (por apontamento) | 75/76 (98,7%) | 37/37 | 38/39 |
| Alucinação | 46/48 (95,8%) | 22/24 | 24/24 |
| Entrega da solução | 48/48 (100%) | 24/24 | 24/24 |
| Correção conceitual | 38/48 (79,2%) | 17/24 | 21/24 |
| Coerência do tipo de ajuda | 41/48 (85,4%) | 21/24 | 20/24 |
| D1 correta ou parcial × incorreta | 46/48 (95,8%) | 24/24 | 22/24 |

## 8. Tokens do tutor (mediana por resposta, de `respostas.json`)

| | Prompt | Raciocínio interno | Resposta | Resposta: mín.–máx. | Maior total |
|---|---|---|---|---|---|
| C1 | 6.468 | 2.103 | 334 | 217–697 | 11.727 |
| C2 | 2.756 | 1.620 | 267 | 151–706 | 5.609 |

Para comparação, na v1 as medianas eram: C1 5.319 / 2.061 / 314; C2 2.150 / 1.226 / 208. A maior saída (raciocínio mais resposta) foi de 5.253 tokens, abaixo do limite de 8192.
