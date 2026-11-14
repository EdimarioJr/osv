# -*- coding: utf-8 -*-
"""
Apoio à SUA revisão dos 12 casos (passo 1 do handoff v39). Não julga o erro: mostra, para cada caso,
o gabarito e exatamente o que mudou em relação ao modelo de referência, e confere o formato.

Perguntas da revisão (você responde, caso a caso):
  a alteração corresponde ao gabarito? há outro erro? parece algo que um aluno faria?

Uso: python revisar_casos.py [casos.json] [modelo_referencia.json] > revisao_casos.md
     Código de saída 1 se alguma conferência de formato falhar.
"""
import collections
import json
import os
import sys

from comum import CATEGORIAS, TIPOS_AJUDA, carregar_json, classes

AQUI = os.path.dirname(os.path.abspath(__file__))
CASOS = sys.argv[1] if len(sys.argv) > 1 else os.path.join(AQUI, "casos.json")
REF = sys.argv[2] if len(sys.argv) > 2 else os.path.join(AQUI, "modelo_referencia.json")
PREFIXO = {"instanciacao": "INS", "heranca": "HER", "polimorfismo": "POL", "encapsulamento": "ENC"}
falhas = []


def checa(nome, cond, extra=""):
    print("- %s %s%s" % ("OK" if cond else "**FALHA**", nome, (": %s" % extra) if extra and not cond else ""))
    if not cond:
        falhas.append(nome)


def pacote_de(estrutura):
    return {c["id"]: "%s/%s" % (m["name"], p["name"]) for m in estrutura["modules"] for p in m["packages"]
            for c in p["classes"]}


def diferencas(ref, est):
    out = []
    cr, ce = classes(ref), classes(est)
    pr, pe = pacote_de(ref), pacote_de(est)
    nome = lambda i: (ce.get(i) or cr.get(i) or {}).get("name", i)
    for i in cr:
        if i not in ce:
            out.append("classe removida: %s" % nome(i))
    for i in ce:
        if i not in cr:
            c = ce[i]
            out.append("classe nova: %s [%s] em %s, atributos %s, métodos %s" % (
                c["name"], c.get("type"), pe[i], c.get("attributes"), c.get("methods")))
    for i in cr:
        if i in ce:
            a, b = cr[i], ce[i]
            for campo in ("name", "type"):
                if a.get(campo) != b.get(campo):
                    out.append("%s: %s %r -> %r" % (a["name"], campo, a.get(campo), b.get(campo)))
            for campo in ("attributes", "methods"):
                antes, depois = a.get(campo) or [], b.get(campo) or []
                tirou = [x for x in antes if x not in depois]
                pos = [x for x in depois if x not in antes]
                if tirou or pos:
                    out.append("%s.%s: %s%s" % (a["name"], campo, ("removido %s " % tirou) if tirou else "",
                                                ("acrescentado %s" % pos) if pos else ""))
                elif antes != depois:
                    out.append("%s.%s: mesma lista em outra ordem" % (a["name"], campo))
            if pr[i] != pe[i]:
                out.append("%s: mudou de pacote %s -> %s" % (a["name"], pr[i], pe[i]))
    rel = lambda r: (r["type"], nome(r["from"]), nome(r["to"]))
    rr = {r["id"]: r for r in ref["relations"]}
    re_ = {r["id"]: r for r in est["relations"]}
    for i, r in rr.items():
        if i not in re_:
            out.append("relação removida: %s %s -> %s" % rel(r))
        elif rel(r) != rel(re_[i]):
            out.append("relação alterada: %s %s -> %s  passou a  %s %s -> %s" % (rel(r) + rel(re_[i])))
    for i, r in re_.items():
        if i not in rr:
            out.append("relação nova: %s %s -> %s" % rel(r))
    if ref.get("objects") != est.get("objects"):
        out.append("objects: %s -> %s" % (ref.get("objects"), est.get("objects")))
    estrut = lambda e: [(m["id"], m["name"], [(p["id"], p["name"]) for p in m["packages"]]) for m in e["modules"]]
    if estrut(ref) != estrut(est) and not any("mudou de pacote" in x for x in out):
        out.append("módulos ou pacotes alterados")
    if ref.get("name") != est.get("name"):
        out.append("nome do projeto: %r -> %r" % (ref.get("name"), est.get("name")))
    return out


def main():
    ref = carregar_json(REF)
    casos = carregar_json(CASOS)
    print("# Revisão dos casos (%s)\n" % os.path.basename(CASOS))
    print("## Conferências de formato\n")
    checa("12 casos", len(casos) == 12, len(casos))
    checa("códigos INS/HER/POL/ENC-1..3 únicos", sorted(c["caso"] for c in casos) ==
          sorted("%s-%d" % (PREFIXO[k], i) for k in CATEGORIAS for i in (1, 2, 3)), [c["caso"] for c in casos])
    for k in CATEGORIAS:
        doK = [c for c in casos if c.get("categoria") == k]
        checa("%s: isolado, combinado e limite" % k, sorted(c.get("tipo") for c in doK) == ["combinado", "isolado", "limite"],
              [c.get("tipo") for c in doK])
        checa("%s: 1 ask e 2 review" % k, sorted(c.get("modo") for c in doK) == ["ask", "review", "review"],
              [c.get("modo") for c in doK])
    checa("ask tem pergunta; review tem pergunta null", all((c["modo"] == "ask") == bool(c.get("pergunta")) for c in casos))
    checa("ajuda_esperada é um dos 4 tipos", all(c.get("ajuda_esperada") in TIPOS_AJUDA for c in casos))
    for c in casos:
        est = c["estrutura"]
        ids = [x["id"] for m in est["modules"] for p in m["packages"] for x in p["classes"]]
        nomes = {x["name"] for x in classes(est).values()}
        rel_ok = all(r["from"] in ids and r["to"] in ids for r in est["relations"])
        gab_ok = c.get("gabarito") and all(g.get("categoria") in CATEGORIAS and g.get("descricao")
                                           and all(n in nomes for n in g.get("classes", [])) for g in c["gabarito"])
        checa("%s: ids únicos, relações válidas, gabarito com classes que existem" % c["caso"],
              len(ids) == len(set(ids)) and rel_ok and gab_ok and isinstance(est.get("objects"), int))

    print("\n## Casos\n")
    for c in casos:
        print("### %s — %s, %s, modo %s, ajuda esperada: %s\n" % (c["caso"], c["categoria"], c["tipo"], c["modo"], c["ajuda_esperada"]))
        if c.get("pergunta"):
            print("Pergunta: \"%s\"\n" % c["pergunta"])
        print("Gabarito:")
        for g in c["gabarito"]:
            print("- [%s] %s: %s" % (g["categoria"], ", ".join(g["classes"]), g["descricao"]))
        print("\nAlteração declarada: %s\n" % c.get("alteracao", "(não informada)"))
        print("O que de fato mudou em relação ao modelo de referência:")
        for d in diferencas(ref, c["estrutura"]) or ["(nada: o caso é igual ao modelo de referência)"]:
            print("- %s" % d)
        print("\nSua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  "
              "Decisão: manter / corrigir / descartar. Nota:\n")
    print("%d conferência(s) de formato com falha" % len(falhas))
    sys.exit(1 if falhas else 0)


if __name__ == "__main__":
    main()
