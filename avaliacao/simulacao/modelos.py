# -*- coding: utf-8 -*-
"""
Gera, para cada aluno simulado, a modelagem da locadora (enunciado.txt) com variações e erros de propósito,
e a sequência de estados intermediários que ele "salvaria" no OSV. Só biblioteca padrão.

Base: avaliacao/modelo_referencia.json (modelo correto da Etapa 3). Os erros vêm do catálogo do TCC
(instanciação, herança, polimorfismo, encapsulamento); cada aluno recebe de 0 a 3.
"""
import copy
import json
import os
import random

AQUI = os.path.dirname(os.path.abspath(__file__))
REFERENCIA = os.path.join(AQUI, "..", "modelo_referencia.json")

# Contagem correta da situação do enunciado: 2 carros, 1 moto, 1 caminhão, 2 clientes, 1 funcionário, 2 aluguéis.
OBJETOS_CORRETOS = {"Carro": 2, "Moto": 1, "Caminhao": 1, "Cliente": 2, "Funcionario": 1, "Aluguel": 2,
                    "Veiculo": 0, "Pessoa": 0}

# --- Erros de propósito (cada função altera o modelo final e devolve a descrição do erro) ---------------

def _classe(est, nome):
    for m in est["modules"]:
        for p in m["packages"]:
            for c in p["classes"]:
                if c["name"] == nome:
                    return c, p
    return None, None


def _publico(texto):
    return "+ " + texto[2:] if texto[:1] in "-#+~" and texto[1:2] == " " else "+ " + texto


def erro_senha_publica(est, rnd):
    c, _ = _classe(est, "Cliente")
    c["attributes"] = [_publico(a) if "senha" in a else a for a in c["attributes"]]
    return "encapsulamento", "senha do Cliente pública"


def erro_tudo_publico(est, rnd):
    for m in est["modules"]:
        for p in m["packages"]:
            for c in p["classes"]:
                c["attributes"] = [_publico(a) for a in c["attributes"]]
    return "encapsulamento", "todos os atributos públicos"


def erro_heranca_abusiva(est, rnd):
    # Aluguel "herda" de Veiculo para reaproveitar o valor-base: não é um tipo de veículo.
    alug, _ = _classe(est, "Aluguel")
    veic, _ = _classe(est, "Veiculo")
    est["relations"] = [r for r in est["relations"] if not (r["from"] == alug["id"] and r["to"] == veic["id"])]
    est["relations"].append({"id": None, "type": "inheritance", "from": alug["id"], "to": veic["id"], "label": "Herança"})
    return "heranca", "Aluguel herda de Veiculo"


def erro_sem_superclasse_pessoa(est, rnd):
    # Não cria Pessoa: Cliente e Funcionario repetem nome e cpf.
    pessoa, pkg = _classe(est, "Pessoa")
    pkg["classes"] = [c for c in pkg["classes"] if c["id"] != pessoa["id"]]
    est["relations"] = [r for r in est["relations"] if pessoa["id"] not in (r["from"], r["to"])]
    for nome in ("Cliente", "Funcionario"):
        c, _ = _classe(est, nome)
        c["attributes"] = ["- nome: String", "- cpf: String"] + c["attributes"]
    return "heranca", "faltou a superclasse Pessoa (atributos repetidos)"


def erro_metodos_sem_sobrescrita(est, rnd):
    # Cada subclasse inventa um método com outro nome em vez de sobrescrever calcularDiaria.
    for nome in ("Carro", "Moto", "Caminhao"):
        c, _ = _classe(est, nome)
        c["methods"] = ["+ calcularDiaria%s(dias:int): double" % nome]
    return "polimorfismo", "subclasses com calcularDiariaX em vez de sobrescrever calcularDiaria"


def erro_tipo_em_atributo(est, rnd):
    # Um atributo "tipo" na superclasse decide a diária; as subclasses não sobrescrevem nada.
    veic, _ = _classe(est, "Veiculo")
    veic["attributes"].append("- tipo: String")
    for nome in ("Carro", "Moto", "Caminhao"):
        c, _ = _classe(est, nome)
        c["methods"] = []
    return "polimorfismo", "atributo tipo em Veiculo no lugar de sobrescrita"


def erro_contagem_dupla(est, rnd):
    # Conta os objetos de novo nas superclasses (cada carro contado como Carro e como Veiculo).
    est["_objetos"] = dict(OBJETOS_CORRETOS, Veiculo=4, Pessoa=3)
    return "instanciacao", "objetos contados também nas superclasses"


def erro_contou_classes(est, rnd):
    # Registra o número de classes no lugar do número de objetos.
    n = sum(len(p["classes"]) for m in est["modules"] for p in m["packages"])
    est["_objetos_total"] = n
    return "instanciacao", "registrou o número de classes (%d) como objetos" % n


ERROS = {
    "encapsulamento": [erro_senha_publica, erro_tudo_publico],
    "heranca": [erro_heranca_abusiva, erro_sem_superclasse_pessoa],
    "polimorfismo": [erro_metodos_sem_sobrescrita, erro_tipo_em_atributo],
    "instanciacao": [erro_contagem_dupla, erro_contou_classes],
}

# --- Perguntas (tom de aluno; algumas ligadas ao erro que ele cometeu) ----------------------------------

PERGUNTAS_GERAIS = [
    "meu modelo ta certo?",
    "o que falta no meu modelo?",
    "qual a diferença entre agregação e associação?",
    "quando eu devo usar herança e quando devo usar associação?",
    "por que Veiculo deveria ser abstrata?",
    "o que significa C = {D, F}?",
    "o que é a visão dinâmica do OSV?",
    "quantos objetos existem na situação do enunciado?",
    "o metodo calcularDiaria precisa aparecer em todas as classes?",
    "qual visibilidade eu uso para os atributos?",
    "o Aluguel deveria ter relação com o Cliente ou com o Funcionario?",
    "o que é polimorfismo nesse problema?",
    "faz sentido a Locadora ser uma classe?",
    "como eu represento o adicional por tonelada do caminhão?",
    "minhas relações fazem sentido?",
    "o que quer dizer herança ser transitiva?",
]

PERGUNTAS_POR_ERRO = {
    "senha do Cliente pública": ["a senha do cliente pode ser publica?", "tem problema deixar a senha com +?"],
    "todos os atributos públicos": ["deixei tudo publico pra facilitar, tem problema?", "por que não posso deixar os atributos públicos?"],
    "Aluguel herda de Veiculo": ["fiz o Aluguel herdar de Veiculo pra usar o valorBase, ta certo?", "o aluguel é um tipo de veiculo?"],
    "faltou a superclasse Pessoa (atributos repetidos)": ["Cliente e Funcionario tem nome e cpf repetido, é normal?", "preciso de uma classe Pessoa?"],
    "subclasses com calcularDiariaX em vez de sobrescrever calcularDiaria": ["fiz um metodo de diaria pra cada veiculo, ta certo?", "como faço pra cada veiculo calcular a diaria de um jeito?"],
    "atributo tipo em Veiculo no lugar de sobrescrita": ["usei um atributo tipo pra saber se é carro ou moto, pode?", "precisa ter metodo nas subclasses se o Veiculo tem o tipo?"],
    "objetos contados também nas superclasses": ["contei 16 objetos, ta certo?", "os carros contam como objeto de Veiculo também?"],
}


def perguntas_do_aluno(rnd, erros, n):
    """n perguntas: até 2 ligadas aos erros do aluno, o resto geral, sem repetir."""
    ligadas = [q for _, desc in erros for q in PERGUNTAS_POR_ERRO.get(desc, [])]
    rnd.shuffle(ligadas)
    escolhidas = ligadas[:min(2, n)]
    resto = [q for q in PERGUNTAS_GERAIS if q not in escolhidas]
    rnd.shuffle(resto)
    escolhidas += resto[:n - len(escolhidas)]
    rnd.shuffle(escolhidas)
    return escolhidas

# --- Variações de nome e layout ----------------------------------------------------------------------------

NOMES_MODULO = ["Locadora", "Sistema Locadora", "LocadoraVeiculos", "locadora"]
NOMES_PACOTE = {
    "frota": ["frota", "veiculos", "Frota", "veiculo"],
    "pessoas": ["pessoas", "Pessoas", "usuarios", "cadastro"],
    "locacao": ["locacao", "aluguel", "Locacao", "negocio"],
}

CLASS_W, CLASS_GAP, PKG_PAD, PKG_HEADER, MOD_HEADER = 320, 40, 20, 52, 60


def _layout(est):
    """Classes lado a lado dentro do pacote; pacotes empilhados no módulo (o canvas ajusta o resto)."""
    for m in est["modules"]:
        y = MOD_HEADER
        largura_mod = 0
        for p in m["packages"]:
            n = max(1, len(p["classes"]))
            for i, c in enumerate(p["classes"]):
                c["position"] = {"x": PKG_PAD + i * (CLASS_W + CLASS_GAP), "y": PKG_HEADER}
                c["size"] = {"width": CLASS_W}
            w = PKG_PAD * 2 + n * CLASS_W + (n - 1) * CLASS_GAP
            altura = 360
            p["position"] = {"x": PKG_PAD, "y": y}
            p["size"] = {"width": w, "height": altura}
            y += altura + PKG_PAD
            largura_mod = max(largura_mod, w + PKG_PAD * 2)
        m["position"] = {"x": 60, "y": 60}
        m["size"] = {"width": largura_mod, "height": y}

# --- Construção do aluno -----------------------------------------------------------------------------------

def _ids_novos(est, base):
    """Ids no formato do canvas (prefixo + timestamp), únicos por aluno."""
    mapa, n = {}, [0]

    def novo(prefixo):
        n[0] += 1
        return "%s%d" % (prefixo, base + n[0])

    for m in est["modules"]:
        m["id"] = novo("m")
        for p in m["packages"]:
            p["id"] = novo("p")
            for c in p["classes"]:
                antigo = c["id"]
                c["id"] = novo("c")
                mapa[antigo] = c["id"]
    for r in est["relations"]:
        r["from"], r["to"] = mapa[r["from"]], mapa[r["to"]]
        r["id"] = novo("r")
    return novo


def montar_aluno(indice, semente):
    """Devolve o plano do aluno: modelo final, erros, estados intermediários e perguntas."""
    rnd = random.Random("%s-%d" % (semente, indice))
    with open(REFERENCIA, encoding="utf-8") as f:
        est = json.load(f)
    est.pop("objects", None)
    novo_id = _ids_novos(est, 1731000000000 + indice * 1000)

    est["modules"][0]["name"] = rnd.choice(NOMES_MODULO)
    for p in est["modules"][0]["packages"]:
        p["name"] = rnd.choice(NOMES_PACOTE.get(p["name"], [p["name"]]))

    # 0 a 3 erros, de categorias diferentes (alguns alunos acertam tudo)
    n_erros = rnd.choices([0, 1, 2, 3], weights=[2, 4, 3, 1])[0]
    erros = []
    # instanciação por último: a contagem olha para as classes que sobraram depois dos outros erros
    for cat in sorted(rnd.sample(sorted(ERROS), n_erros), key=lambda c: c == "instanciacao"):
        erros.append(rnd.choice(ERROS[cat])(est, rnd))
    for r in est["relations"]:
        if not r["id"]:
            r["id"] = novo_id("r")

    # Metade conta objetos por classe (rodapé da classe no canvas); a outra metade só o total
    por_classe = rnd.random() < 0.5
    objetos = est.pop("_objetos", dict(OBJETOS_CORRETOS))
    total_forcado = est.pop("_objetos_total", None)
    _layout(est)

    final = copy.deepcopy(est)
    nomes = {c["id"]: c["name"] for m in final["modules"] for p in m["packages"] for c in p["classes"]}
    if por_classe and total_forcado is None:
        for m in final["modules"]:
            for p in m["packages"]:
                for c in p["classes"]:
                    c["objects"] = objetos.get(c["name"], 0)
        final["objects"] = sum(c.get("objects", 0) for m in final["modules"] for p in m["packages"] for c in p["classes"])
    else:
        final["objects"] = total_forcado if total_forcado is not None else sum(v for v in objetos.values())

    estados = _estados(final, rnd)
    n_salvamentos = rnd.randint(5, 8)
    # escolhe quais estados viram salvamento (sempre o primeiro e o último)
    meio = sorted(rnd.sample(range(1, len(estados) - 1), n_salvamentos - 2))
    salvamentos = [estados[0]] + [estados[i] for i in meio] + [estados[-1]]
    concluido = rnd.random() < 0.6

    return {
        "indice": indice,
        "nome": "Aluno Simulado %02d" % indice,
        "email": "aluno-sim-%02d@sim.osv.test" % indice,
        "titulo": "[SIM] Locadora - aluno %02d" % indice,
        "descricao": "Modelagem simulada do enunciado da locadora (dados sintéticos para teste).",
        "erros": [{"categoria": c, "descricao": d} for c, d in erros],
        "objetos_por_classe": por_classe and total_forcado is None,
        "concluido": concluido,
        "salvamentos": salvamentos,
        "perguntas": perguntas_do_aluno(rnd, erros, 5),
        "nomes_classes": nomes,
    }


def _estados(final, rnd):
    """Oito estados, do esqueleto ao modelo final, na ordem em que um aluno costuma construir."""
    def vazio_de(est, campos):
        e = copy.deepcopy(est)
        for m in e["modules"]:
            for p in m["packages"]:
                for c in p["classes"]:
                    for campo in campos:
                        if campo == "objects":
                            c.pop("objects", None)
                        else:
                            c[campo] = []
        return e

    sem_vis = lambda t: t[2:] if t[:1] in "-#+~" and t[1:2] == " " else t

    s1 = vazio_de(final, ["attributes", "methods", "objects"])
    for m in s1["modules"]:
        for p in m["packages"]:
            p["classes"] = []
    s1["relations"], s1["objects"] = [], 0

    s2 = vazio_de(final, ["attributes", "methods", "objects"])            # classes só com nome
    for m in s2["modules"]:
        for p in m["packages"]:
            for c in p["classes"]:
                c["type"] = "concrete"
    s2["relations"], s2["objects"] = [], 0

    s3 = vazio_de(final, ["methods", "objects"])                           # atributos, muitos sem visibilidade
    for m in s3["modules"]:
        for p in m["packages"]:
            for c in p["classes"]:
                c["type"] = "concrete"
                c["attributes"] = [sem_vis(a) if rnd.random() < 0.6 else a for a in c["attributes"]]
    s3["relations"], s3["objects"] = [], 0

    s4 = vazio_de(final, ["objects"])                                      # métodos
    for (m4, m3) in zip(s4["modules"], s3["modules"]):
        for (p4, p3) in zip(m4["packages"], m3["packages"]):
            for (c4, c3) in zip(p4["classes"], p3["classes"]):
                c4["attributes"] = c3["attributes"]
    s4["relations"], s4["objects"] = [], 0

    s5 = copy.deepcopy(s4)                                                 # heranças e classes abstratas
    s5["relations"] = [r for r in final["relations"] if r["type"] == "inheritance"]

    s6 = copy.deepcopy(final)                                              # demais relações, ainda sem objetos
    for m in s6["modules"]:
        for p in m["packages"]:
            for c in p["classes"]:
                c.pop("objects", None)
    s6["objects"] = 0
    for (m6, m5) in zip(s6["modules"], s5["modules"]):
        for (p6, p5) in zip(m6["packages"], m5["packages"]):
            for (c6, c5) in zip(p6["classes"], p5["classes"]):
                c6["attributes"] = c5["attributes"]

    s7 = copy.deepcopy(final)                                              # visibilidades e objetos
    s8 = copy.deepcopy(final)                                              # versão entregue (igual à final)
    return [s1, s2, s3, s4, s5, s6, s7, s8]


if __name__ == "__main__":
    plano = montar_aluno(1, "tcc")
    print(json.dumps({k: v for k, v in plano.items() if k != "salvamentos"}, ensure_ascii=False, indent=1))
    print("salvamentos:", len(plano["salvamentos"]))
