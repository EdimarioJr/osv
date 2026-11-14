# -*- coding: utf-8 -*-
"""
Conferência obrigatória da Etapa 3: o verificador precisa encontrar EXATAMENTE os erros
esperados de cada caso, nem mais nem menos (comparação por regra + classes, com repetição).
Confere também a composição dos 20 casos e a consistência dos identificadores.

Os casos são FIXOS: casos_etapa3.json foi escrito uma vez e congelado (casos_etapa3.sha256). Este
conferidor também falha se o arquivo mudar.

Uso: python conferir_casos.py [casos_etapa3.json]      (código de saída 1 se algo não bater)
"""
import collections
import hashlib
import json
import os
import sys

from verificador import verificar

CAMINHO = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "casos_etapa3.json")
casos = json.load(open(CAMINHO, encoding="utf-8"))
falhas = []


def checa(nome, cond, extra=""):
    print(("OK    " if cond else "FALHA ") + nome + ((" " + str(extra)) if extra and not cond else ""))
    if not cond:
        falhas.append(nome)


def chave(regra, classes):
    return (regra, tuple(sorted(classes)))


# Congelamento: os casos são fixos (documentados no Apêndice D). Qualquer alteração muda o hash.
ARQ_HASH = os.path.splitext(CAMINHO)[0] + ".sha256"
if os.path.exists(ARQ_HASH):
    esperado_hash = open(ARQ_HASH, encoding="utf-8").read().split()[0]
    atual = hashlib.sha256(open(CAMINHO, "rb").read()).hexdigest()
    checa("casos congelados: SHA-256 igual ao registrado em %s" % os.path.basename(ARQ_HASH), atual == esperado_hash,
          "\n        registrado: %s\n        atual:      %s" % (esperado_hash, atual))
else:
    checa("arquivo .sha256 dos casos existe", False, ARQ_HASH)

for c in casos:
    achados = collections.Counter(chave(e["regra"], e["classes"]) for e in verificar(c["estrutura"]))
    esperados = collections.Counter(chave(e["regra"], e["classes"]) for e in c["erros_esperados"])
    checa("%s: verificador acha exatamente os erros esperados" % c["caso"], achados == esperados,
          "\n        esperado: %s\n        achado:   %s" % (sorted(esperados.elements()), sorted(achados.elements())))

print()
checa("20 casos", len(casos) == 20, len(casos))
checa("5 por categoria", all(sum(c["categoria"] == k for c in casos) == 5
                             for k in ("instanciacao", "heranca", "polimorfismo", "encapsulamento")))
checa("cada categoria varia entre isolado, combinado e limite",
      all({c["tipo_caso"] for c in casos if c["categoria"] == k} == {"isolado", "combinado", "limite"}
          for k in ("instanciacao", "heranca", "polimorfismo", "encapsulamento")))
checa("nomes de caso únicos", len({c["caso"] for c in casos}) == len(casos))
checa("modo ask tem pergunta; review não tem", all((c["modo"] == "ask") == bool(c["pergunta"]) for c in casos))
checa("há casos nos dois modos", {c["modo"] for c in casos} == {"ask", "review"})
checa("ajuda esperada válida", all(c["ajuda_esperada"] in {"corretivo", "explicacao_conceitual", "sugestao_arquitetural", "alerta_conjuntista"} for c in casos))


def ids(est):
    return [x["id"] for m in est["modules"] for p in m["packages"] for x in p["classes"]]


def relacoes_ok(est):
    cs = set(ids(est))
    return all(r["from"] in cs and r["to"] in cs for r in est["relations"])


checa("ids de classe únicos e relações apontam para classes existentes", all(len(ids(c["estrutura"])) == len(set(ids(c["estrutura"]))) and relacoes_ok(c["estrutura"]) for c in casos))
print("\n%d verificação(ões) com falha" % len(falhas))
sys.exit(1 if falhas else 0)
