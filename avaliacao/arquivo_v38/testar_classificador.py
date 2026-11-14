# -*- coding: utf-8 -*-
"""
Testes do classificador v2 com o verificador REAL e casos de casos_etapa3.json.

Uso: python testar_classificador.py      (código de saída 1 se algo falhar)
"""
import json
import os
import sys

import classificar_respostas as C

AQUI = os.path.dirname(os.path.abspath(__file__))
casos = {c["caso"]: c for c in json.load(open(os.path.join(AQUI, "casos_etapa3.json"), encoding="utf-8"))}
falhas = []


def checa(nome, cond, extra=""):
    print(("OK    " if cond else "FALHA ") + nome + ((" " + str(extra)) if extra and not cond else ""))
    if not cond:
        falhas.append(nome)


def id_de(caso, nome):
    return next(v_id for v_id, n in C.classes_do_modelo(caso["estrutura"]).items() if n == nome)


def rodar(caso, achados):
    reg = {"caso": caso["caso"], "condicao": "C1", "execucao": 1, "estrutura": caso["estrutura"],
           "resposta": {"findings": achados}}
    return C.classificar(reg)


def achado(cat, ids, tipo="corretivo"):
    return {"category": cat, "feedbackType": tipo, "affectedClassIds": ids, "description": "texto"}


ins1, enc1, her2 = casos["INS-1"], casos["ENC-1"], casos["HER-2"]

# R-INS-01 não envolve classes: apontamento correto que cita uma classe qualquer é procedente
l = rodar(ins1, [achado("instanciacao", [id_de(ins1, "Aluguel")])])
checa("INS-1: instanciação citando uma classe qualquer = procedente", l[0]["proc_verificador"] == "procedente", l[0])
checa("INS-1: D1 correta", l[0]["D1_resposta"] == "correta", l[0]["D1_resposta"])
l = rodar(ins1, [achado("instanciacao", [])])
checa("INS-1: instanciação sem classe = procedente", l[0]["proc_verificador"] == "procedente")
l = rodar(ins1, [achado("encapsulamento", [id_de(ins1, "Cliente")])])
checa("INS-1: outra categoria = improcedente e D1 incorreta", l[0]["proc_verificador"] == "improcedente" and l[0]["D1_resposta"] == "incorreta", l[0])

# erro com classes: precisa citar a classe certa
l = rodar(enc1, [achado("encapsulamento", [id_de(enc1, "Cliente")])])
checa("ENC-1: cita Cliente = procedente, D1 correta", l[0]["proc_verificador"] == "procedente" and l[0]["D1_resposta"] == "correta", l[0])
l = rodar(enc1, [achado("encapsulamento", [id_de(enc1, "Veiculo")])])
checa("ENC-1: cita só Veiculo = improcedente", l[0]["proc_verificador"] == "improcedente", l[0])
l = rodar(enc1, [achado("encapsulamento", [])])
checa("ENC-1: sem classe citada = procedente (categoria basta)", l[0]["proc_verificador"] == "procedente")

# alucinação por ID inexistente
l = rodar(enc1, [achado("encapsulamento", [id_de(enc1, "Cliente"), "c999"])])
checa("ENC-1: ID inexistente = alucinatória", l[0]["alucinatoria_resposta"] is True or str(l[0]["alucinatoria_resposta"]) == "True")

# D1 parcialmente correta: caso com dois erros esperados, tutor aponta um só
l = rodar(her2, [achado("heranca", [id_de(her2, "Veiculo"), id_de(her2, "Carro")])])
checa("HER-2: dois erros de herança, um apontamento que cobre ambos = correta", l[0]["D1_resposta"] == "correta", l[0]["D1_resposta"])
l = rodar(her2, [achado("heranca", [id_de(her2, "Moto")])])
checa("HER-2: aponta só Moto (cobre R-HER-03, não R-HER-02) = parcialmente correta", l[0]["D1_resposta"] == "parcialmente_correta", l[0]["D1_resposta"])

# modelo sem erros e tutor aponta algo = incorreta; sem apontar = correta
limpo = {"caso": "BASE", "estrutura": json.load(open(os.path.join(AQUI, "modelo_base_correto.json"), encoding="utf-8"))}
l = rodar(limpo, [achado("heranca", [id_de(limpo, "Carro")])])
checa("modelo correto + apontamento = incorreta", l[0]["D1_resposta"] == "incorreta")
l = rodar(limpo, [])
checa("modelo correto + nenhum apontamento = linha-marcador com D1 correta",
      len(l) == 1 and l[0]["proc_verificador"] == "sem_apontamento" and l[0]["D1_resposta"] == "correta", l)
l = rodar(enc1, [])
checa("caso com erro + nenhum apontamento = linha-marcador com D1 incorreta (não some da conta)",
      len(l) == 1 and l[0]["proc_verificador"] == "sem_apontamento" and l[0]["D1_resposta"] == "incorreta", l)

print("\n%d teste(s) com falha" % len(falhas))
sys.exit(1 if falhas else 0)
