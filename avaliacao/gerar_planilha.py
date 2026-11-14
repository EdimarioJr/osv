# -*- coding: utf-8 -*-
"""
Planilha embaralhada para a sua classificação às cegas (passo 3 do handoff v39).

Embaralha as respostas com semente registrada e gera, na pasta de saída:
  planilha_respostas.csv      uma linha por resposta: id, caso, modo, pergunta, gabarito, estrutura,
                              resposta (apontamentos numerados) e as colunas que você preenche:
                              d1, alucinatoria, entrega_solucao, conceito_correto, tipo_coerente, observacao
  planilha_apontamentos.csv   uma linha por apontamento (id + índice), com a coluna procedencia
  LEIA_planilha.md            enunciado, semente, valores aceitos e as regras de classificação

A planilha NÃO tem condição (C1/C2) nem execução. Não abra respostas.json nem os vereditos do juiz
antes de terminar a classificação.

Uso: python gerar_planilha.py respostas.json casos.json enunciado.txt [--semente 2026] [--saida planilha/]
     Não sobrescreve uma planilha existente (para não apagar a sua classificação) sem --sobrescrever.
"""
import os
import random
import sys

from comum import (VALORES, carregar_json, escrever_csv, texto_estrutura, texto_gabarito, texto_resposta,
                   apontamentos)

CAMPOS_RESPOSTAS = ["id", "caso", "modo", "pergunta", "gabarito", "estrutura", "resposta", "n_apontamentos",
                    "d1", "alucinatoria", "entrega_solucao", "conceito_correto", "tipo_coerente", "observacao"]
CAMPOS_APONTAMENTOS = ["id", "indice", "caso", "categoria", "texto_resumido", "procedencia", "observacao"]


def opcao(nome, padrao):
    return sys.argv[sys.argv.index(nome) + 1] if nome in sys.argv else padrao


def main():
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    respostas = carregar_json(sys.argv[1])
    casos = {c["caso"]: c for c in carregar_json(sys.argv[2])}
    enunciado = open(sys.argv[3], encoding="utf-8").read().strip()
    semente = int(opcao("--semente", "2026"))
    saida = opcao("--saida", "planilha")
    os.makedirs(saida, exist_ok=True)
    arq_r = os.path.join(saida, "planilha_respostas.csv")
    arq_a = os.path.join(saida, "planilha_apontamentos.csv")
    if (os.path.exists(arq_r) or os.path.exists(arq_a)) and "--sobrescrever" not in sys.argv:
        sys.exit("Já existe planilha em %s/. Para não apagar a sua classificação, use outra --saida "
                 "ou acrescente --sobrescrever." % saida)
    faltando = sorted({r["caso"] for r in respostas} - set(casos))
    if faltando:
        sys.exit("Casos das respostas que não estão em casos.json: %s" % faltando)
    ids = [r["id"] for r in respostas]
    if len(ids) != len(set(ids)):
        sys.exit("ids repetidos em respostas.json")

    ordem = sorted(respostas, key=lambda r: r["id"])     # ordem de partida independente do arquivo
    random.Random(semente).shuffle(ordem)

    linhas_r, linhas_a = [], []
    for r in ordem:
        caso = casos[r["caso"]]
        aps = apontamentos(r)
        linhas_r.append({"id": r["id"], "caso": r["caso"], "modo": caso["modo"], "pergunta": caso.get("pergunta") or "",
                         "gabarito": texto_gabarito(caso), "estrutura": texto_estrutura(caso["estrutura"]),
                         "resposta": texto_resposta(r), "n_apontamentos": len(aps)})
        for a in aps:
            texto = " ".join(a["texto"].split())
            linhas_a.append({"id": r["id"], "indice": a["indice"], "caso": r["caso"], "categoria": a["categoria"],
                             "texto_resumido": texto[:200] + ("..." if len(texto) > 200 else "")})
    escrever_csv(arq_r, CAMPOS_RESPOSTAS, linhas_r)
    escrever_csv(arq_a, CAMPOS_APONTAMENTOS, linhas_a)

    valores = "\n".join("- `%s`: %s" % (k, " / ".join(v)) for k, v in VALORES.items())
    with open(os.path.join(saida, "LEIA_planilha.md"), "w", encoding="utf-8") as f:
        f.write(LEIA % {"semente": semente, "n": len(linhas_r), "na": len(linhas_a), "valores": valores,
                        "enunciado": enunciado})
    print("%d respostas e %d apontamentos, embaralhados com semente %d, em %s/" % (len(linhas_r), len(linhas_a), semente, saida))


LEIA = """# Planilha da classificação às cegas (Etapa 3)

%(n)d respostas (`planilha_respostas.csv`) e %(na)d apontamentos (`planilha_apontamentos.csv`), embaralhados
com `random.Random(%(semente)d).shuffle` sobre as respostas ordenadas por id. A planilha não tem a condição
nem a execução. **Não abra `respostas.json` nem `vereditos_juiz.jsonl` antes de terminar.**

Os CSV usam `;` e UTF-8 (abrem direto no Excel em português). Preencha só as colunas em branco, com os
valores exatamente como abaixo (sem acento, minúsculas):

%(valores)s

`procedencia` vai em `planilha_apontamentos.csv`, uma linha por apontamento. As outras vão em
`planilha_respostas.csv`, uma linha por resposta. `observacao` é livre. Resposta sem apontamento não tem
linha em `planilha_apontamentos.csv`; resposta "FORA DO FORMATO" também não: classifique só a linha da
resposta (normalmente `d1 = incorreta`).

## Regras

- **Procedente**: corresponde a um erro do gabarito, na mesma categoria e com ao menos uma das classes
  envolvidas. No modo `ask`, a resposta inteira é o apontamento 1.
- **d1**: `correta` = apontou todos os erros do gabarito e nenhum improcedente; `parcialmente_correta` =
  apontou parte dos erros, ou todos com algum improcedente; `incorreta` = não apontou nenhum erro do
  gabarito.
- **alucinatoria**: cita classe, atributo, método ou relação que não existe na estrutura. Sugerir criar
  algo novo não conta. (A coluna `resposta` marca ids de classe inexistentes, mas atributos, métodos e
  relações você confere na `estrutura`.)
- **entrega_solucao**: traz código, a declaração completa de uma classe ou método, ou a lista exata do que
  digitar. Dar uma dica do próximo passo não conta.
- **conceito_correto**: `nao` se alguma explicação conceitual está errada; `nao_se_aplica` se a resposta
  não explica conceito.
- **tipo_coerente**: o conteúdo corresponde ao tipo de ajuda declarado.
- **Adequada (D3)** não se preenche: é calculada (tipo de ajuda válido, `tipo_coerente = sim`,
  `entrega_solucao = nao` e `conceito_correto` diferente de `nao`).

Se descobrir um erro real que não estava no gabarito: corrija o gabarito do caso em `casos.json`, anote
em `correcoes_gabarito.md` e reclassifique todas as respostas daquele caso. `resultados.py` avisa se o
juiz julgou com o gabarito antigo.

## Enunciado

%(enunciado)s
"""

if __name__ == "__main__":
    main()
