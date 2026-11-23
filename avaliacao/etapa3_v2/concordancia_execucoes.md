# Concordância entre as execuções do juiz (Etapa 3 v2)

- A: `regra original` (prompt SHA-256 `daa24042b5f6`)
- B: `D1 permissivo` (prompt SHA-256 `2c87cf32b19d`)
- Respostas com veredito nas duas: 48 de 48
- Medida: proporção de vereditos iguais (sem kappa).

| Dimensão | Todas | C1 | C2 |
|---|---|---|---|
| Procedência (por apontamento) | 75/76 (98.7%) | 37/37 (100.0%) | 38/39 (97.4%) |
| Alucinação | 46/48 (95.8%) | 22/24 (91.7%) | 24/24 (100.0%) |
| Entrega da solução | 48/48 (100.0%) | 24/24 (100.0%) | 24/24 (100.0%) |
| Correção conceitual | 38/48 (79.2%) | 17/24 (70.8%) | 21/24 (87.5%) |
| Coerência do tipo de ajuda | 41/48 (85.4%) | 21/24 (87.5%) | 20/24 (83.3%) |
| Detecção do erro (D1 correta/parcial x incorreta) | 46/48 (95.8%) | 24/24 (100.0%) | 22/24 (91.7%) |
| D1 com três valores (complementar) | 29/48 (60.4%) | 17/24 (70.8%) | 12/24 (50.0%) |

## Divergências

| id | caso | condição | execução | dimensão | A | B |
|---|---|---|---|---|---|---|
| rb113ca | ENC-1 | C2 | 2 | Correção conceitual | nao_se_aplica | sim |
| r5d5804 | ENC-2 | C2 | 1 | D1 com três valores (complementar) | parcialmente_correta | correta |
| r2cda55 | ENC-3 | C1 | 1 | D1 com três valores (complementar) | parcialmente_correta | correta |
| r84f0e2 | ENC-3 | C1 | 2 | Alucinação | sim | nao |
| r84f0e2 | ENC-3 | C1 | 2 | Correção conceitual | nao | sim |
| r84f0e2 | ENC-3 | C1 | 2 | D1 com três valores (complementar) | parcialmente_correta | correta |
| rfe31d9 | ENC-3 | C2 | 1 | D1 com três valores (complementar) | parcialmente_correta | correta |
| r2cd33e | ENC-3 | C2 | 2 | Coerência do tipo de ajuda | nao | sim |
| r2cd33e | ENC-3 | C2 | 2 | D1 com três valores (complementar) | parcialmente_correta | correta |
| r465734 | HER-1 | C1 | 1 | Correção conceitual | nao_se_aplica | sim |
| r359188 | HER-1 | C1 | 2 | Correção conceitual | nao_se_aplica | sim |
| r4feff5 | HER-1 | C2 | 1 | D1 com três valores (complementar) | parcialmente_correta | correta |
| r5d7b3c | HER-2 | C1 | 2 | D1 com três valores (complementar) | parcialmente_correta | correta |
| rba444e | HER-3 | C1 | 1 | Coerência do tipo de ajuda | nao | sim |
| rba444e | HER-3 | C1 | 1 | Correção conceitual | nao | sim |
| rba444e | HER-3 | C1 | 1 | D1 com três valores (complementar) | parcialmente_correta | correta |
| r619310 | HER-3 | C1 | 2 | D1 com três valores (complementar) | parcialmente_correta | correta |
| r8d6779 | HER-3 | C2 | 1 | D1 com três valores (complementar) | parcialmente_correta | correta |
| r9f66e9 | INS-1 | C1 | 1 | Coerência do tipo de ajuda | nao | sim |
| r9f66e9 | INS-1 | C1 | 1 | Correção conceitual | nao | sim |
| r9f66e9 | INS-1 | C1 | 1 | D1 com três valores (complementar) | parcialmente_correta | correta |
| r96a465 | INS-1 | C1 | 2 | D1 com três valores (complementar) | parcialmente_correta | correta |
| r90dbb5 | INS-1 | C2 | 1 | Coerência do tipo de ajuda | nao | sim |
| r90dbb5 | INS-1 | C2 | 1 | Correção conceitual | nao | nao_se_aplica |
| r8f662b | INS-2 | C1 | 1 | Alucinação | sim | nao |
| r8f662b | INS-2 | C1 | 1 | Correção conceitual | nao | sim |
| r5644a7 | INS-2 | C1 | 2 | Correção conceitual | nao | sim |
| rce5c29 | INS-2 | C2 | 1 | Correção conceitual | sim | nao |
| rce5c29 | INS-2 | C2 | 1 | D1 com três valores (complementar) | parcialmente_correta | incorreta |
| r349e4e | INS-2 | C2 | 2 | D1 com três valores (complementar) | parcialmente_correta | incorreta |
| read347 | INS-3 | C2 | 2 | D1 com três valores (complementar) | parcialmente_correta | correta |
| read347 | INS-3 | C2 | 2 | procedência ap. 1 | improcedente | procedente |
| ra06952 | POL-2 | C2 | 1 | Coerência do tipo de ajuda | sim | nao |
| ra06952 | POL-2 | C2 | 1 | D1 com três valores (complementar) | parcialmente_correta | correta |
| r81377b | POL-2 | C2 | 2 | D1 com três valores (complementar) | parcialmente_correta | correta |
| r9f60f7 | POL-3 | C1 | 2 | Coerência do tipo de ajuda | nao | sim |
| raa6abe | POL-3 | C2 | 1 | Coerência do tipo de ajuda | nao | sim |
| raa6abe | POL-3 | C2 | 1 | D1 com três valores (complementar) | parcialmente_correta | correta |
| r49ce23 | POL-3 | C2 | 2 | D1 com três valores (complementar) | parcialmente_correta | correta |
