# -*- coding: utf-8 -*-
"""
Confere o adaptador de_osv() e a interface verificar(estrutura) com um JSON no formato
exato que o OSV grava em Project.structure (frontend/src/components/canvas/types.ts):

  { name, modules: [{id, name, packages: [{id, name, classes: [{id, name, type,
    attributes: string[], methods: string[]}]}]}],
    relations: [{id, type: inheritance|association|aggregation, from, to, label}],
    objects }

Atributos e métodos são texto livre ("nome:Tipo", "nome(param:Tipo):Retorno"); a
visibilidade só existe se o estudante digitar o prefixo (+, -, #, ~ ou public/private...).
Herança: from = subclasse, to = superclasse (a seta fica no destino).

NÃO substitui a conferência com uma exportação real (handoff v38, seção 4).

Uso: python testar_adaptador.py
"""
import copy, sys

import verificador_modelos as V
from verificador import verificar, verificar_completo


def classe(cid, nome, tipo, atributos=(), metodos=()):
    return {"id": cid, "name": nome, "type": tipo, "attributes": list(atributos),
            "methods": list(metodos), "position": {"x": 0, "y": 0}}


def heranca(rid, sub, sup):
    return {"id": rid, "type": "inheritance", "from": sub, "to": sup, "label": "Herança"}


def modelo_osv_correto():
    diaria = "+ calcularDiaria(dias:int): double"
    return {
        "name": "Locadora",
        "modules": [{"id": "m1", "name": "Locadora", "position": {"x": 0, "y": 0}, "packages": [
            {"id": "p1", "name": "frota", "classes": [
                classe("v", "Veiculo", "abstract", ["- placa: String", "- modelo: String", "- ano: int", "# valorBase: double"], [diaria]),
                classe("c", "Carro", "concrete", [], [diaria]),
                classe("m", "Moto", "concrete", [], [diaria]),
                classe("k", "Caminhao", "concrete", ["- adicionalTonelada: double"], [diaria]),
            ]},
            {"id": "p2", "name": "pessoas", "classes": [
                classe("p", "Pessoa", "abstract", ["- nome: String", "- cpf: String"]),
                classe("cl", "Cliente", "concrete", ["- cnh: String", "- senha: String"]),
                classe("f", "Funcionario", "concrete", ["- matricula: String"]),
            ]},
            {"id": "p3", "name": "locacao", "classes": [
                classe("a", "Aluguel", "concrete", ["- diasAluguel: int", "- dataRetirada: Date"], ["+ calcularTotal(): double"]),
            ]},
        ]}],
        "relations": [
            heranca("r1", "c", "v"), heranca("r2", "m", "v"), heranca("r3", "k", "v"),
            heranca("r4", "cl", "p"), heranca("r5", "f", "p"),
            {"id": "r6", "type": "association", "from": "a", "to": "cl", "label": "Associação"},
            {"id": "r7", "type": "association", "from": "a", "to": "v", "label": "Associação"},
        ],
        "objects": 9,
    }


falhas = []


def checa(nome, cond, extra=""):
    print(("OK    " if cond else "FALHA ") + nome + (" " + str(extra) if extra and not cond else ""))
    if not cond:
        falhas.append(nome)


est = modelo_osv_correto()
mod = V.de_osv(est)
checa("adaptador: 8 classes lidas", len(mod["classes"]) == 8, len(mod["classes"]))
checa("adaptador: 5 heranças (subclasse, superclasse)", sorted(mod["heranca"]) == sorted([("c", "v"), ("m", "v"), ("k", "v"), ("cl", "p"), ("f", "p")]), mod["heranca"])
checa("adaptador: 2 associações", len(mod["associacoes"]) == 2, mod["associacoes"])
checa("adaptador: contador de objetos = 9", mod["objetos"] == 9, mod["objetos"])
checa("adaptador: visibilidade lida dos prefixos", mod["tem_visibilidade"])
checa("adaptador: senha privada", any(a["nome"] == "senha" and a["visibilidade"] == "private" for a in mod["classes"]["cl"]["atributos"]))
checa("adaptador: parâmetros do método", mod["classes"]["c"]["metodos"][0]["parametros"] == ["dias:int"], mod["classes"]["c"]["metodos"])

r = verificar_completo(est)
checa("modelo correto: 0 erros", r["erros_total"] == 0, [a["regra"] for a in r["achados"]])
checa("modelo correto: 8/8 reconhecidas", r["reconhecimento"] == "8/8", r["reconhecimento"])
checa("modelo correto: nada não avaliável", r["nao_avaliaveis"] == [], r["nao_avaliaveis"])
checa("interface: lista vazia no modelo correto", verificar(est) == [], verificar(est))

# erro plantado: Carro e Moto sem superclasse -> R-HER-03 (e R-POL-03), com NOMES das classes
e2 = copy.deepcopy(est)
e2["relations"] = [x for x in e2["relations"] if x["id"] not in ("r1", "r2")]
erros = verificar(e2)
checa("interface: formato {regra, categoria, classes}", all(set(x) == {"regra", "categoria", "classes"} for x in erros), erros)
checa("plantado: R-HER-03 com nomes das classes", any(x["regra"] == "R-HER-03" and {"Carro", "Moto"} <= set(x["classes"]) for x in erros), erros)

# senha pública -> R-ENC-01 na classe Cliente
e3 = copy.deepcopy(est)
e3["modules"][0]["packages"][1]["classes"][1]["attributes"][1] = "+ senha: String"
checa("plantado: senha pública -> R-ENC-01 em Cliente", {"regra": "R-ENC-01", "categoria": "encapsulamento", "classes": ["Cliente"]} in verificar(e3), verificar(e3))

# contador de objetos errado -> R-INS-01 (sem classes)
e4 = copy.deepcopy(est)
e4["objects"] = 4
checa("plantado: objects=4 -> R-INS-01 sem classes", {"regra": "R-INS-01", "categoria": "instanciacao", "classes": []} in verificar(e4), verificar(e4))

# formato padrão do editor ("nome:Tipo", sem prefixo): encapsulamento não avaliável
e5 = copy.deepcopy(est)
for p in e5["modules"][0]["packages"]:
    for c in p["classes"]:
        c["attributes"] = [a.lstrip("+-#~ ").replace(": ", ":") for a in c["attributes"]]
checa("sem prefixo de visibilidade: R-ENC não avaliável", any("R-ENC" in n for n in verificar_completo(e5)["nao_avaliaveis"]), verificar_completo(e5)["nao_avaliaveis"])

print("\n%d teste(s) com falha" % len(falhas))
sys.exit(1 if falhas else 0)
