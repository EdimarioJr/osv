# -*- coding: utf-8 -*-
"""
Verificador objetivo de modelos orientados a objetos e de respostas do tutor.

Propriedades:
  * DETERMINÍSTICO: a mesma entrada produz sempre a mesma saída (sem aleatoriedade e sem LLM).
  * CEGO AO GRUPO: a única entrada é a estrutura do projeto (JSON), sem qualquer identificação.
  * REPETÍVEL: as regras estão numeradas (REGRAS) e os parâmetros da tarefa ficam em config_locadora.json.

Uso:
    python verificador_modelos.py modelo.json [config_locadora.json]
"""
import json
import re
import sys
import unicodedata
from collections import defaultdict

VERSAO_REGRAS = "1.0"
CATEGORIAS = ("instanciacao", "heranca", "polimorfismo", "encapsulamento")
TIPOS_AJUDA = ("corretivo", "explicacao_conceitual", "sugestao_arquitetural", "alerta_conjuntista")
LIMITE_CARACTERES = 1500          # D3: tamanho máximo da resposta (parâmetro)

# ---------------------------------------------------------------------------
# Registro das regras (fonte única: o Apêndice D é gerado a partir daqui)
# ---------------------------------------------------------------------------
REGRAS = [
    # id, categoria, conta no desfecho principal?, formulação objetiva
    ("R-INS-01", "instanciacao", True,
     "O contador de objetos do projeto está fora do conjunto de valores aceitáveis para a situação do enunciado (9, ou 10 se a locadora for modelada como objeto)."),
    ("R-INS-02", "instanciacao", True,
     "Duas ou mais classes têm nomes que diferem apenas por um sufixo numérico final e possuem o mesmo conjunto de atributos (uma classe por instância, por exemplo Carro1 e Carro2). Conta 1 erro por grupo."),
    ("R-HER-01", "heranca", True,
     "Há ciclo na relação de herança, incluindo uma classe que herda de si mesma e duas classes que herdam uma da outra (viola irreflexividade e assimetria). Conta 1 erro por ciclo."),
    ("R-HER-02", "heranca", True,
     "Há herança entre duas classes reconhecidas que não pertence às hierarquias esperadas (Veículo → Carro, Moto, Caminhão; Pessoa → Cliente, Funcionário), incluindo herança invertida. Conta 1 erro por relação."),
    ("R-HER-03", "heranca", True,
     "Existem duas ou mais classes reconhecidas de uma mesma hierarquia esperada sem nenhuma superclasse comum, ou uma única filha reconhecida que não herda da raiz reconhecida. Conta 1 erro por hierarquia."),
    ("R-HER-04", "heranca", True,
     "Um atributo é declarado na subclasse com o mesmo nome de um atributo de uma de suas superclasses (redeclaração). Conta 1 erro por atributo."),
    ("R-POL-01", "polimorfismo", True,
     "Uma subclasse reconhecida de Veículo não declara nenhum método de cálculo da diária com o mesmo nome do método da raiz (ou, se a raiz não o declara, nenhum método cujo nome contenha “diaria”). Conta 1 erro por subclasse."),
    ("R-POL-02", "polimorfismo", True,
     "Uma subclasse reconhecida de Veículo declara o método de cálculo da diária com o mesmo nome do método da raiz, mas com lista de parâmetros diferente (sobrecarga no lugar de sobrescrita). Conta 1 erro por subclasse."),
    ("R-POL-03", "polimorfismo", True,
     "Métodos de cálculo da diária com o mesmo nome e a mesma lista de parâmetros aparecem em classes sem superclasse comum (polimorfismo sem hierarquia). Conta 1 erro por conjunto de classes, exceto quando são Veículo e suas subclasses esperadas, caso já contado em R-HER-03."),
    ("R-ENC-01", "encapsulamento", True,
     "Um atributo sensível (nome contendo cpf, cnh ou senha) tem visibilidade pública. Conta 1 erro por atributo."),
    ("R-ENC-02", "encapsulamento", True,
     "Um atributo não tem visibilidade definida (somente avaliada se o projeto registra visibilidade). Conta 1 erro por atributo."),
    ("R-ENC-03", "encapsulamento", True,
     "Uma classe com dois ou mais atributos tem todos eles públicos. Conta 1 erro por classe."),
    ("R-OUT-01", "outros", False, "Classe de referência do enunciado ausente (informativo)."),
    ("R-OUT-02", "outros", False, "Associação ou agregação esperada ausente entre Aluguel e Cliente ou entre Aluguel e Veículo (informativo)."),
    ("R-OUT-03", "outros", False, "Raiz de hierarquia (Veículo ou Pessoa) declarada como classe concreta em vez de abstrata (informativo; abstração)."),
]
_REGRA = {r[0]: r for r in REGRAS}


def norm(s):
    s = unicodedata.normalize("NFKD", str(s))
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]", "", s.lower())


def carregar_config(caminho):
    with open(caminho, encoding="utf-8") as f:
        cfg = json.load(f)
    cfg["_sin"] = {canon: {norm(x) for x in [canon] + sins} for canon, sins in cfg["classes_referencia"].items()}
    return cfg


# ---------------------------------------------------------------------------
# Normalização do JSON do OSV  (ADAPTADOR: ajustar às chaves reais do OSV)
# ---------------------------------------------------------------------------
_VIS = {"public": "public", "publico": "public", "+": "public",
        "private": "private", "privado": "private", "-": "private",
        "protected": "protected", "protegido": "protected", "#": "protected",
        "package": "package", "pacote": "package", "~": "package"}


def _vis(v):
    if v is None:
        return None
    return _VIS.get(norm(v) if re.search(r"[a-zA-Z]", str(v)) else str(v).strip(), None)


def _parse_atributo(a):
    if isinstance(a, dict):
        return {"nome": a.get("name", a.get("nome", "")), "tipo": a.get("type", a.get("tipo", "")),
                "visibilidade": _vis(a.get("visibility", a.get("visibilidade")))}
    m = re.match(r"^\s*(?:(public|private|protected|publico|privado|protegido|[+\-#~])\s*)?([^:\s(]+)\s*(?::\s*(.+))?$", str(a), re.I)
    if not m:
        return {"nome": str(a), "tipo": "", "visibilidade": None}
    return {"nome": m.group(2), "tipo": (m.group(3) or "").strip(), "visibilidade": _vis(m.group(1))}


def _parse_metodo(m):
    if isinstance(m, dict):
        params = m.get("parameters", m.get("parametros", []))
        if isinstance(params, str):
            params = [p for p in params.split(",") if p.strip()]
        return {"nome": m.get("name", m.get("nome", "")), "parametros": [str(p) for p in params],
                "retorno": m.get("returnType", m.get("retorno", "")), "visibilidade": _vis(m.get("visibility", m.get("visibilidade")))}
    r = re.match(r"^\s*(?:(public|private|protected|publico|privado|protegido|[+\-#~])\s*)?([^\s(]+)\s*\((.*?)\)\s*(?::\s*(.+))?$", str(m), re.I)
    if not r:
        return {"nome": str(m), "parametros": [], "retorno": "", "visibilidade": None}
    params = [p.strip() for p in r.group(3).split(",") if p.strip()]
    return {"nome": r.group(2), "parametros": params, "retorno": (r.group(4) or "").strip(), "visibilidade": _vis(r.group(1))}


def _sig(m):
    """Lista de parâmetros normalizada (pelos tipos quando houver 'nome:Tipo')."""
    return tuple(norm(p.split(":")[-1]) if ":" in p else norm(p) for p in m["parametros"])


def _achar_classes(no, saida):
    if isinstance(no, dict):
        if "name" in no and ("attributes" in no or "methods" in no or str(no.get("type", "")).lower() in ("abstract", "concrete", "interface")):
            saida.append(no)
        for v in no.values():
            _achar_classes(v, saida)
    elif isinstance(no, list):
        for v in no:
            _achar_classes(v, saida)


def de_osv(estrutura):
    """Converte o JSON do OSV no modelo normalizado. Ver README: confirmar com uma exportação real."""
    brutas = []
    _achar_classes(estrutura, brutas)
    classes, vistos = {}, 0
    for c in brutas:
        cid = str(c.get("id", c["name"]))
        tipo = str(c.get("type", "concrete")).lower()
        classes[cid] = {"nome": c["name"], "tipo": tipo if tipo in ("abstract", "concrete", "interface") else "concrete",
                        "atributos": [_parse_atributo(a) for a in c.get("attributes", [])],
                        "metodos": [_parse_metodo(m) for m in c.get("methods", [])]}
    heranca, assoc = [], []

    def rels(no):
        if isinstance(no, dict):
            for k, v in no.items():
                if "relation" in norm(k) and isinstance(v, list):
                    for r in v:
                        if not isinstance(r, dict):
                            continue
                        t = norm(r.get("type", r.get("tipo", "")))
                        a = r.get("subclass", r.get("subclasse", r.get("source", r.get("from"))))
                        b = r.get("superclass", r.get("superclasse", r.get("target", r.get("to"))))
                        if a is None or b is None:
                            continue
                        if any(x in t for x in ("inherit", "heran", "generaliz")):
                            heranca.append((str(a), str(b)))
                        elif any(x in t for x in ("assoc", "aggreg", "agrega", "compos")):
                            assoc.append((str(a), str(b)))
                else:
                    rels(v)
        elif isinstance(no, list):
            for v in no:
                rels(v)
    rels(estrutura)
    objetos = None
    if isinstance(estrutura, dict):
        for k in ("objects", "objetos"):
            if isinstance(estrutura.get(k), int):
                objetos = estrutura[k]
    tem_vis = any(a["visibilidade"] for c in classes.values() for a in c["atributos"])
    return {"classes": classes, "heranca": heranca, "associacoes": assoc, "objetos": objetos, "tem_visibilidade": tem_vis}


# ---------------------------------------------------------------------------
# Grafo de herança
# ---------------------------------------------------------------------------
def _ancestrais(heranca):
    """Conjunto de ancestrais (transitivo) de cada classe, por busca em largura; correto mesmo com ciclos."""
    pais = defaultdict(set)
    for sub, sup in heranca:
        pais[sub].add(sup)
    nos = set(pais) | {sup for _, sup in heranca}
    resultado = {}
    for c in nos:
        vistos, fila = set(), list(pais.get(c, ()))
        while fila:
            p = fila.pop()
            if p in vistos:
                continue
            vistos.add(p)
            fila.extend(pais.get(p, ()))
        resultado[c] = vistos
    return resultado


def _ciclos(heranca):
    """Componentes fortemente conexos (Tarjan) com ciclo."""
    g = defaultdict(list)
    nos = set()
    for a, b in heranca:
        g[a].append(b)
        nos |= {a, b}
    idx, low, pilha, na, comps, cont = {}, {}, [], set(), [], [0]

    def forte(v):
        idx[v] = low[v] = cont[0]
        cont[0] += 1
        pilha.append(v)
        na.add(v)
        for w in g[v]:
            if w not in idx:
                forte(w)
                low[v] = min(low[v], low[w])
            elif w in na:
                low[v] = min(low[v], idx[w])
        if low[v] == idx[v]:
            comp = []
            while True:
                w = pilha.pop()
                na.discard(w)
                comp.append(w)
                if w == v:
                    break
            comps.append(comp)
    for v in sorted(nos):
        if v not in idx:
            forte(v)
    return [sorted(c) for c in comps if len(c) > 1 or (c[0], c[0]) in set(heranca)]


# ---------------------------------------------------------------------------
# Verificação do modelo
# ---------------------------------------------------------------------------
def verificar(modelo, cfg):
    cl = modelo["classes"]
    achados, info, nao_aval = [], [], []

    def add(regra, ids, desc):
        achados.append({"regra": regra, "categoria": _REGRA[regra][1], "ids": sorted(ids),
                        "elementos": [cl[i]["nome"] for i in sorted(ids) if i in cl], "descricao": desc})

    # reconhecimento de classes de referência
    rec = {}
    for cid, c in cl.items():
        for canon, sins in cfg["_sin"].items():
            if norm(c["nome"]) in sins and canon not in rec:
                rec[canon] = cid
    canon_de = {cid: canon for canon, cid in rec.items()}
    anc = _ancestrais(modelo["heranca"])
    hier = cfg["hierarquias_esperadas"]
    aceitaveis = set(cfg["objetos_aceitaveis"])

    # ---- Instanciação
    if modelo["objetos"] is None:
        nao_aval.append("R-INS-01: contador de objetos ausente no JSON")
    elif modelo["objetos"] not in aceitaveis:
        add("R-INS-01", [], "contador de objetos = %d; aceitáveis: %s" % (modelo["objetos"], sorted(aceitaveis)))
    grupos = defaultdict(list)
    for cid, c in cl.items():
        n = norm(c["nome"])
        if re.search(r"\d+$", n):
            grupos[(re.sub(r"\d+$", "", n), frozenset(norm(a["nome"]) for a in c["atributos"]))].append(cid)
    for (pref, _), ids in grupos.items():
        if pref and len(ids) >= 2:
            add("R-INS-02", ids, "classes que diferem só por sufixo numérico: " + ", ".join(cl[i]["nome"] for i in sorted(ids)))

    # ---- Herança
    for comp in _ciclos(modelo["heranca"]):
        add("R-HER-01", comp, "ciclo de herança entre " + ", ".join(cl[i]["nome"] for i in comp if i in cl))
    esperado = {(f, raiz) for raiz, filhas in hier.items() for f in filhas}
    for sub, sup in modelo["heranca"]:
        if sub in canon_de and sup in canon_de and sub != sup and (canon_de[sub], canon_de[sup]) not in esperado:
            add("R-HER-02", [sub, sup], "%s herda de %s, fora das hierarquias esperadas" % (cl[sub]["nome"], cl[sup]["nome"]))
    for raiz, filhas in hier.items():
        presentes = [rec[f] for f in filhas if f in rec]
        if len(presentes) >= 2:
            comum = set.intersection(*[anc.get(p, set()) for p in presentes])
            if not comum:
                add("R-HER-03", presentes, "%s sem superclasse comum" % ", ".join(cl[p]["nome"] for p in presentes))
        elif len(presentes) == 1 and raiz in rec and rec[raiz] not in anc.get(presentes[0], set()):
            add("R-HER-03", [presentes[0], rec[raiz]], "%s não herda de %s" % (cl[presentes[0]]["nome"], cl[rec[raiz]]["nome"]))
    for sub in sorted(anc):
        if sub not in cl:
            continue
        proprios = {norm(a["nome"]) for a in cl[sub]["atributos"]}
        for sup in sorted(anc[sub]):
            if sup in cl and sup != sub:
                for dup in sorted(proprios & {norm(a["nome"]) for a in cl[sup]["atributos"]}):
                    add("R-HER-04", [sub, sup], "atributo %s redeclarado em %s e %s" % (dup, cl[sub]["nome"], cl[sup]["nome"]))

    # ---- Polimorfismo
    pad = norm(cfg["metodo_polimorfico"]["padrao_nome"])
    raiz_v = rec.get(cfg["metodo_polimorfico"]["raiz"])
    m_raiz = None
    if raiz_v:
        cands = [m for m in cl[raiz_v]["metodos"] if pad in norm(m["nome"])]
        m_raiz = cands[0] if cands else None
    for f in hier.get(cfg["metodo_polimorfico"]["raiz"], []):
        if f not in rec:
            continue
        cid = rec[f]
        dos = [m for m in cl[cid]["metodos"] if pad in norm(m["nome"])]
        if not dos:
            add("R-POL-01", [cid], "%s não declara método de cálculo da diária" % cl[cid]["nome"])
        elif m_raiz is not None:
            mesmo_nome = [m for m in dos if norm(m["nome"]) == norm(m_raiz["nome"])]
            if mesmo_nome and not any(_sig(m) == _sig(m_raiz) for m in mesmo_nome):
                add("R-POL-02", [cid, raiz_v], "%s: método %s com parâmetros diferentes dos da raiz (sobrecarga)" % (cl[cid]["nome"], mesmo_nome[0]["nome"]))
            elif not mesmo_nome:
                add("R-POL-01", [cid], "%s não sobrescreve %s" % (cl[cid]["nome"], m_raiz["nome"]))
    por_assin = defaultdict(set)
    for cid, c in cl.items():
        for m in c["metodos"]:
            if pad in norm(m["nome"]):
                por_assin[(norm(m["nome"]), _sig(m))].add(cid)
    filhas_veic = {rec[f] for f in hier.get(cfg["metodo_polimorfico"]["raiz"], []) if f in rec} | ({raiz_v} if raiz_v else set())
    for _, ids in por_assin.items():
        if len(ids) >= 2:
            comum = set.intersection(*[anc.get(i, set()) | {i} for i in ids]) if ids else set()
            if not comum and not ids <= filhas_veic:      # se são Veículo e suas filhas, já foi contado em R-HER-03
                add("R-POL-03", ids, "método de diária repetido em classes sem superclasse comum")

    # ---- Encapsulamento
    if not modelo["tem_visibilidade"]:
        nao_aval.append("R-ENC-01/02/03: o projeto não registra visibilidade de atributos")
    else:
        sens = [norm(s) for s in cfg["atributos_sensiveis"]]
        for cid, c in cl.items():
            for a in c["atributos"]:
                n = norm(a["nome"])
                if any(s in n for s in sens) and a["visibilidade"] == "public":
                    add("R-ENC-01", [cid], "atributo sensível %s.%s é público" % (c["nome"], a["nome"]))
                if not a["visibilidade"]:
                    add("R-ENC-02", [cid], "atributo %s.%s sem visibilidade" % (c["nome"], a["nome"]))
            if len(c["atributos"]) >= 2 and all(a["visibilidade"] == "public" for a in c["atributos"]):
                add("R-ENC-03", [cid], "todos os atributos de %s são públicos" % c["nome"])

    # ---- Informativos (não contam)
    for canon in cfg["classes_referencia"]:
        if canon not in rec:
            info.append({"regra": "R-OUT-01", "descricao": "classe de referência ausente: " + canon})
    for a, b in cfg["relacoes_esperadas"]:
        if a in rec and b in rec:
            if not any({x, y} == {rec[a], rec[b]} for x, y in modelo["associacoes"]):
                info.append({"regra": "R-OUT-02", "descricao": "relação esperada ausente: %s–%s" % (a, b)})
    for raiz in hier:
        if raiz in rec and cl[rec[raiz]]["tipo"] != "abstract":
            info.append({"regra": "R-OUT-03", "descricao": "%s é concreta (abstração)" % raiz})

    contam = [a for a in achados if _REGRA[a["regra"]][2]]
    por_cat = {c: sum(1 for a in contam if a["categoria"] == c) for c in CATEGORIAS}
    return {"versao_regras": VERSAO_REGRAS, "erros_total": len(contam), "erros_por_categoria": por_cat,
            "n_classes": len(cl), "erros_por_classe": round(len(contam) / len(cl), 4) if cl else None,
            "reconhecimento": "%d/%d" % (len(rec), len(cfg["classes_referencia"])),
            "achados": achados, "informativos": info, "nao_avaliaveis": nao_aval}


# ---------------------------------------------------------------------------
# Respostas do tutor: classificação objetiva
# ---------------------------------------------------------------------------
def _cat(s):
    n = norm(s or "")
    for chave, cat in (("instanc", "instanciacao"), ("heran", "heranca"), ("polimorf", "polimorfismo"), ("encapsul", "encapsulamento")):
        if chave in n:
            return cat
    return None


def classificar_apontamento(apontamento, resultado):
    """Retorna 'procedente', 'improcedente' ou 'nao_classificavel'.
    Procedente: o verificador encontrou, na mesma estrutura, erro da mesma categoria que envolva
    pelo menos uma das classes citadas (ou qualquer classe, se o apontamento não citar nenhuma)."""
    cat = _cat(apontamento.get("category") or apontamento.get("questionCategory"))
    if cat is None:
        return "nao_classificavel"
    ids = {str(i) for i in (apontamento.get("affectedClassIds") or [])}
    for a in resultado["achados"]:
        if a["categoria"] == cat and (not ids or ids & set(a["ids"]) or not a["ids"]):
            return "procedente"
    return "improcedente"


def sinalizadores(texto, ids_citados, modelo):
    """D2 automático. alucinatoria: cita elemento inexistente; diretiva: entrega código ou declaração pronta."""
    existentes = set()
    for c in modelo["classes"].values():
        existentes |= {norm(c["nome"])} | {norm(a["nome"]) for a in c["atributos"]} | {norm(m["nome"]) for m in c["metodos"]}
    citados = {norm(x) for x in re.findall(r"`([^`\n]+)`", texto or "") if not x.startswith("``")}
    inexistentes = [x for x in citados if x and x not in existentes]
    ids_fora = [i for i in (ids_citados or []) if str(i) not in modelo["classes"]]
    alucinatoria = bool(inexistentes or ids_fora)
    diretiva = bool(re.search(r"```", texto or "") or re.search(r"(?m)^\s*(class|def|public|private|protected)\b.*[\{\(:]\s*$", texto or ""))
    return {"alucinatoria": alucinatoria, "excessivamente_diretiva": diretiva}


def adequacao(tipo_ajuda, texto, sinais):
    """D3: tipo de ajuda válido, não diretiva e dentro do limite de tamanho."""
    return "adequada" if (norm(tipo_ajuda) in {norm(t) for t in TIPOS_AJUDA} and not sinais["excessivamente_diretiva"]
                          and len(texto or "") <= LIMITE_CARACTERES) else "inadequada"


def avaliar_revisao(saida, modelo, resultado):
    """Avalia uma resposta de revisão completa: D1 por caso, D2 e D3 por apontamento."""
    ap = saida.get("findings", [])
    classes = [classificar_apontamento(a, resultado) for a in ap]
    cobertos = 0
    for ach in resultado["achados"]:
        if any(_cat(a.get("category")) == ach["categoria"] and (not a.get("affectedClassIds") or {str(i) for i in a["affectedClassIds"]} & set(ach["ids"]) or not ach["ids"]) for a in ap):
            cobertos += 1
    total = len(resultado["achados"])
    improc = classes.count("improcedente")
    if total == 0:
        d1 = "correta" if improc == 0 else "incorreta"
    elif cobertos == total and improc == 0:
        d1 = "correta"
    elif cobertos == 0:
        d1 = "incorreta"
    else:
        d1 = "parcialmente_correta"
    det = []
    for a, c in zip(ap, classes):
        txt = a.get("description", "")
        s = sinalizadores(txt, a.get("affectedClassIds"), modelo)
        det.append({"classificacao": c, "sinalizadores": s, "d3": adequacao(a.get("feedbackType"), txt, s)})
    return {"d1": d1, "erros_esperados": total, "erros_cobertos": cobertos, "improcedentes": improc, "apontamentos": det}


def corrigido(achado, modelo_depois, cfg):
    """Um apontamento procedente foi corrigido se o mesmo achado (regra + elementos) não existe na versão seguinte."""
    r = verificar(modelo_depois, cfg)
    return not any(a["regra"] == achado["regra"] and a["elementos"] == achado["elementos"] for a in r["achados"])


def elemento_alterado(ids, modelo_antes, modelo_depois):
    """Um apontamento improcedente foi seguido se a classe citada mudou na versão seguinte."""
    return any(json.dumps(modelo_antes["classes"].get(i), sort_keys=True) != json.dumps(modelo_depois["classes"].get(i), sort_keys=True)
               or json.dumps(sorted(x for x in modelo_antes["heranca"] if i in x)) != json.dumps(sorted(x for x in modelo_depois["heranca"] if i in x))
               for i in ids)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    cfg = carregar_config(sys.argv[2] if len(sys.argv) > 2 else "config_locadora.json")
    with open(sys.argv[1], encoding="utf-8") as f:
        dados = json.load(f)
    modelo = dados if "classes" in dados and isinstance(dados["classes"], dict) and "heranca" in dados else de_osv(dados)
    print(json.dumps(verificar(modelo, cfg), ensure_ascii=False, indent=2))
