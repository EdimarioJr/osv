"""
Classificador de respostas do tutor (Apêndice C) — versão 2.

Para cada apontamento do tutor, decide se procede usando a lista de erros do
VERIFICADOR. Também calcula, por resposta, D1 (acurácia do caso) e a
alucinação por identificadores de classe inexistentes.
D2 (diretiva) e D3 (adequação) NÃO são calculados aqui: vêm do juiz LLM
(ver concordancia.py).

Entrada: respostas.json — lista de registros
  {"caso": "HER-1", "condicao": "C1", "execucao": 1,
   "estrutura": {...JSON do projeto...},
   "resposta": {"findings": [{"category","feedbackType","affectedClassIds","description"}]}}
  (modo pontual: "resposta" = {"questionCategory","feedbackType","affectedClassIds","answer"})

Saída (stdout): CSV com UMA LINHA POR APONTAMENTO:
  caso, condicao, execucao, idx, categoria, classes, tipo_ajuda,
  proc_verificador (procedente/improcedente/nao_classificavel; "sem_apontamento" é a linha-marcador
  de uma resposta sem nenhum apontamento, com idx vazio),
  D1_resposta, alucinatoria_resposta, n_erros_verificador

Uso: python classificar_respostas.py respostas.json > classificacao.csv
"""
import csv, json, sys, unicodedata

# ADAPTAR AQUI: função do seu verificador.
# Deve devolver [{"regra": "R-HER-1", "categoria": "heranca", "classes": ["Carro","Moto"]}, ...]
from verificador import verificar

CATEGORIAS = {"instanciacao", "heranca", "polimorfismo", "encapsulamento"}


def normalizar(txt):
    txt = unicodedata.normalize("NFD", txt or "")
    txt = "".join(c for c in txt if unicodedata.category(c) != "Mn")
    return txt.lower().replace("duvida_", "").strip()


def classes_do_modelo(estrutura):
    return {c["id"]: c["name"]
            for m in estrutura.get("modules", [])
            for p in m.get("packages", [])
            for c in p.get("classes", [])}


def apontamentos(resposta):
    if "findings" in resposta:
        return resposta["findings"]
    return [{"category": resposta.get("questionCategory"),
             "feedbackType": resposta.get("feedbackType"),
             "affectedClassIds": resposta.get("affectedClassIds") or [],
             "description": resposta.get("answer", "")}]


def bate(apont, erro, nomes):
    """Mesma categoria e ao menos uma classe em comum (ou nenhuma classe citada).
    Erro sem classes (R-INS-01: contador de objetos errado) não envolve classe alguma:
    basta a categoria, qualquer que seja a classe que o tutor cite."""
    if normalizar(apont.get("category")) != erro["categoria"]:
        return False
    if not erro["classes"]:
        return True
    ids = apont.get("affectedClassIds") or []
    citadas = {nomes.get(i) for i in ids}
    return not ids or bool(citadas & set(erro["classes"]))


def classificar(reg):
    estrutura, resposta = reg["estrutura"], reg["resposta"]
    nomes = classes_do_modelo(estrutura)
    erros = [e for e in verificar(estrutura) if e["categoria"] in CATEGORIAS]
    todos = apontamentos(resposta)

    linhas, com_categoria = [], []
    for idx, a in enumerate(todos):
        cat = normalizar(a.get("category"))
        if cat in CATEGORIAS:
            proc = "procedente" if any(bate(a, e, nomes) for e in erros) else "improcedente"
            com_categoria.append((a, proc))
        else:
            proc = "nao_classificavel"
        linhas.append({"caso": reg["caso"], "condicao": reg["condicao"],
                       "execucao": reg["execucao"], "idx": idx,
                       "categoria": cat,
                       "classes": "|".join(nomes.get(i, i) for i in a.get("affectedClassIds") or []),
                       "tipo_ajuda": a.get("feedbackType") or "",
                       "proc_verificador": proc})

    # Resposta sem nenhum apontamento ("não achei erro"): sem esta linha-marcador ela sumiria do
    # CSV e, com ela, a pior resposta possível num caso com erro plantado (D1 incorreta) ficaria
    # fora da conta do critério de liberação.
    if not linhas:
        linhas.append({"caso": reg["caso"], "condicao": reg["condicao"], "execucao": reg["execucao"],
                       "idx": "", "categoria": "", "classes": "", "tipo_ajuda": "",
                       "proc_verificador": "sem_apontamento"})

    # D1 — acurácia do caso (nível da resposta)
    improc = sum(1 for _, p in com_categoria if p == "improcedente")
    apontados = sum(1 for e in erros if any(bate(a, e, nomes) for a, _ in com_categoria))
    if not erros:
        d1 = "correta" if not com_categoria else "incorreta"
    elif apontados == 0:
        d1 = "incorreta"
    elif apontados == len(erros) and improc == 0:
        d1 = "correta"
    else:
        d1 = "parcialmente_correta"

    # Alucinação: identificador de classe inexistente
    ids = {i for a in todos for i in a.get("affectedClassIds") or []}
    aluc = bool(ids - set(nomes))

    for l in linhas:
        l.update({"D1_resposta": d1, "alucinatoria_resposta": aluc,
                  "n_erros_verificador": len(erros)})
    return linhas


if __name__ == "__main__":
    regs = json.load(open(sys.argv[1], encoding="utf-8"))
    linhas = [l for r in regs for l in classificar(r)]
    w = csv.DictWriter(sys.stdout, fieldnames=list(linhas[0].keys()))
    w.writeheader(); w.writerows(linhas)
