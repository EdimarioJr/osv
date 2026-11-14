# Simulação de alunos (dados sintéticos)

Simula 30 alunos fazendo o enunciado da locadora (`../enunciado.txt`) no OSV, pela API. Cada aluno cria a conta, cria o projeto, salva a modelagem de 5 a 8 vezes (cada salvamento vira uma versão) e faz 5 perguntas ao tutor no meio do caminho. Cerca de 30% das perguntas são feitas com edições ainda não salvas.

- Base: `../modelo_referencia.json`. Cada aluno recebe de 0 a 3 erros de propósito, de categorias diferentes (encapsulamento, herança, polimorfismo, instanciação). Algumas perguntas tratam do próprio erro.
- Marcação: e-mail `aluno-sim-NN@sim.osv.test` e título `[SIM] ...`. Esses dados **não** são de alunos reais e devem ficar fora das análises com alunos de verdade.
- Gabarito: `saida/plano_*.json` registra os erros de cada aluno. `saida/execucao_*.jsonl` registra cada ação e as respostas do tutor.
- Mesma `--semente` = mesmos modelos e perguntas.

## Rodar

```bash
export OSV_API_URL="https://<backend>.onrender.com"
export OSV_SIM_SENHA="<senha forte só para as contas simuladas>"
python3 simular_alunos.py --plano          # só o plano, sem rede
python3 simular_alunos.py --alunos 2       # ensaio
python3 simular_alunos.py --inicio 3 --alunos 28   # o resto
```

Opções: `--sem-tutor`, `--perguntas N`, `--concorrencia 3`, `--intervalo-tutor 8` (segundos entre chamadas ao LLM), `--pausa 2`, `--refazer`, `--sim` (sem confirmação).

## Apagar

```bash
psql "$DATABASE_URL" -f limpar_simulacao.sql   # External Database URL do Render
```

Apaga as contas `@sim.osv.test`, os projetos que só elas têm, as versões e as interações com o tutor.
