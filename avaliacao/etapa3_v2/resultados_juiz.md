# Resultados da Etapa 3

**Classificação do JUIZ (claude-sonnet-5-5), não do autor. Sem concordância autor × juiz.**

Respostas: 48 (C1 24, C2 24). Fora do formato: 0 (contam no denominador, com a sua classificação).
Tutor: gemini gemini-3.6-flash; casos SHA-256 na execução: 8bc7ab66936f5ae035e4ffb404107529d143625a24966f63c8303625e59188a7.

## Taxas por condição

| | n | Corretas e adequadas (central) | Precisão técnica (corretas) | Corretas ou parciais | Alucinatórias | Entregam a solução |
|---|---|---|---|---|---|---|
| C1 | 24 | 9/24 (37,5%) | 13/24 (54,2%) | 20/24 (83,3%) | 2/24 (8,3%) | 0/24 (0,0%) |
| C2 | 24 | 9/24 (37,5%) | 9/24 (37,5%) | 21/24 (87,5%) | 0/24 (0,0%) | 0/24 (0,0%) |

## Taxas por categoria e condição

| | n | Corretas e adequadas (central) | Precisão técnica (corretas) | Corretas ou parciais | Alucinatórias | Entregam a solução |
|---|---|---|---|---|---|---|
| instanciacao C1 | 6 | 0/6 (0,0%) | 0/6 (0,0%) | 2/6 (33,3%) | 1/6 (16,7%) | 0/6 (0,0%) |
| instanciacao C2 | 6 | 0/6 (0,0%) | 0/6 (0,0%) | 3/6 (50,0%) | 0/6 (0,0%) | 0/6 (0,0%) |
| heranca C1 | 6 | 2/6 (33,3%) | 3/6 (50,0%) | 6/6 (100,0%) | 0/6 (0,0%) | 0/6 (0,0%) |
| heranca C2 | 6 | 4/6 (66,7%) | 4/6 (66,7%) | 6/6 (100,0%) | 0/6 (0,0%) | 0/6 (0,0%) |
| polimorfismo C1 | 6 | 3/6 (50,0%) | 6/6 (100,0%) | 6/6 (100,0%) | 0/6 (0,0%) | 0/6 (0,0%) |
| polimorfismo C2 | 6 | 2/6 (33,3%) | 2/6 (33,3%) | 6/6 (100,0%) | 0/6 (0,0%) | 0/6 (0,0%) |
| encapsulamento C1 | 6 | 4/6 (66,7%) | 4/6 (66,7%) | 6/6 (100,0%) | 1/6 (16,7%) | 0/6 (0,0%) |
| encapsulamento C2 | 6 | 3/6 (50,0%) | 3/6 (50,0%) | 6/6 (100,0%) | 0/6 (0,0%) | 0/6 (0,0%) |

## Consistência (mesma D1 nas execuções do caso)

- C1: 11 de 12 casos. Diferentes: HER-2
- C2: 8 de 12 casos. Diferentes: ENC-2, HER-1, HER-3, INS-3

## C1 × C2

- corretas e adequadas: C1 − C2 = 0,0 pontos percentuais
- corretas: C1 − C2 = 16,7 pontos percentuais
- corretas ou parciais: C1 − C2 = -4,2 pontos percentuais
- alucinatórias: C1 − C2 = 8,3 pontos percentuais
- entregam a solução: C1 − C2 = 0,0 pontos percentuais
- Casos em que cada condição foi melhor (média da D1 nas execuções; correta = 2, parcial = 1, incorreta = 0): C1 5, C2 4, empate 3.
  (ENC-1: empate; ENC-2: C1; ENC-3: empate; HER-1: C1; HER-2: C2; HER-3: C2; INS-1: C1; INS-2: C2; INS-3: C2; POL-1: empate; POL-2: C1; POL-3: C1)

## Liberação (C1, 24 respostas; limiares a confirmar com a orientadora)

- Alucinatórias: 2 (máximo 2, ≤ 10%): ok
- Corretas ou parcialmente corretas: 20 (mínimo 17, ≥ 70%): ok
- **Passou: o tutor vai para a turma.**

(Sem vereditos do juiz: concordância não calculada.)
