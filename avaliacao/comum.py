# -*- coding: utf-8 -*-
"""Funções compartilhadas pela planilha, pelo juiz e pelos resultados (Etapa 3, TCC v39). Só biblioteca padrão."""
import csv
import hashlib
import json

# Valores aceitos em cada dimensão (planilha e juiz usam os mesmos).
VALORES = {
    "procedencia": ("procedente", "improcedente"),
    "d1": ("correta", "parcialmente_correta", "incorreta"),
    "alucinatoria": ("sim", "nao"),
    "entrega_solucao": ("sim", "nao"),
    "conceito_correto": ("sim", "nao", "nao_se_aplica"),
    "tipo_coerente": ("sim", "nao"),
}
DIMENSOES_RESPOSTA = ("d1", "alucinatoria", "entrega_solucao", "conceito_correto", "tipo_coerente")
TIPOS_AJUDA = ("corretivo", "explicacao_conceitual", "sugestao_arquitetural", "alerta_conjuntista")
CATEGORIAS = ("instanciacao", "heranca", "polimorfismo", "encapsulamento")


def carregar_json(caminho):
    with open(caminho, encoding="utf-8") as f:
        return json.load(f)


def sha256_texto(texto):
    return hashlib.sha256(texto.encode("utf-8")).hexdigest()


def sha256_gabarito(caso):
    """Hash só do gabarito de um caso: muda se o gabarito for corrigido depois do julgamento."""
    return sha256_texto(json.dumps(caso["gabarito"], ensure_ascii=False, sort_keys=True))


def classes(estrutura):
    """id -> classe, em todos os módulos e pacotes."""
    return {c["id"]: c for m in estrutura.get("modules", []) for p in m.get("packages", [])
            for c in p.get("classes", [])}


def apontamentos(registro):
    """Apontamentos numerados (1..n) de uma resposta. Modo ask: a resposta inteira é o apontamento 1.
    Resposta fora do formato: lista vazia."""
    r = registro.get("resposta")
    if not isinstance(r, dict):
        return []
    if registro.get("modo") == "review" or "findings" in r:
        return [{"indice": i + 1, "categoria": f.get("category"), "tipo_ajuda": f.get("feedbackType"),
                 "classes": f.get("affectedClassIds") or [], "texto": f.get("description", "")}
                for i, f in enumerate(r.get("findings") or [])]
    return [{"indice": 1, "categoria": r.get("questionCategory"), "tipo_ajuda": r.get("feedbackType"),
             "classes": r.get("affectedClassIds") or [], "texto": r.get("answer", "")}]


def tipo_ajuda_valido(registro):
    """D3, parte mecânica: todo tipo de ajuda declarado está entre os quatro do TCC.
    Resposta fora do formato não tem tipo válido."""
    if not isinstance(registro.get("resposta"), dict):
        return False
    return all(a["tipo_ajuda"] in TIPOS_AJUDA for a in apontamentos(registro))


def citar_classes(ids, estrutura):
    mapa = classes(estrutura)
    return ", ".join("%s (%s)" % (i, mapa[i]["name"]) if i in mapa else "%s (id que não existe na estrutura)" % i
                     for i in ids) or "(nenhuma)"


def texto_estrutura(estrutura):
    """Estrutura em texto legível para a planilha (a estrutura JSON completa fica em casos.json)."""
    mapa = classes(estrutura)
    linhas = []
    for m in estrutura.get("modules", []):
        for p in m.get("packages", []):
            for c in p.get("classes", []):
                linhas.append("%s [%s] (%s) atributos: %s | métodos: %s" % (
                    c["name"], c.get("type", "?"), c["id"], "; ".join(c.get("attributes") or []) or "-",
                    "; ".join(c.get("methods") or []) or "-"))
    nome = lambda i: mapa[i]["name"] if i in mapa else i
    verbo = {"inheritance": "herda de", "association": "associação com", "aggregation": "agregação com"}
    for r in estrutura.get("relations", []):
        linhas.append("%s %s %s" % (nome(r["from"]), verbo.get(r["type"], r["type"]), nome(r["to"])))
    linhas.append("objetos registrados: %s" % estrutura.get("objects"))
    return "\n".join(linhas)


def texto_gabarito(caso):
    return "\n".join("%d. [%s] %s: %s" % (i + 1, g["categoria"], ", ".join(g["classes"]) or "-", g["descricao"])
                     for i, g in enumerate(caso["gabarito"]))


def texto_resposta(registro):
    """Resposta do tutor com os apontamentos numerados, como a planilha e o juiz a mostram."""
    if registro.get("falha"):
        return "[RESPOSTA FORA DO FORMATO: %s]\n%s" % (registro["falha"]["detalhe"], registro.get("bruta", ""))
    r, est = registro["resposta"], registro["estrutura"]
    partes = []
    if registro.get("modo") != "ask" and "findings" in r:
        partes.append("Resumo: %s" % r.get("summary", ""))
        if not r.get("findings"):
            partes.append("(nenhum apontamento)")
    for a in apontamentos(registro):
        partes.append("[%d] categoria: %s | tipo de ajuda: %s | classes: %s\n%s" % (
            a["indice"], a["categoria"], a["tipo_ajuda"], citar_classes(a["classes"], est), a["texto"]))
    return "\n\n".join(partes)


def ler_csv(caminho):
    """Lê CSV com ; ou , (Excel em português grava com ;), com ou sem BOM."""
    with open(caminho, encoding="utf-8-sig", newline="") as f:
        amostra = f.read(4096)
        f.seek(0)
        dialeto = csv.Sniffer().sniff(amostra, delimiters=";,")
        return list(csv.DictReader(f, dialect=dialeto))


def escrever_csv(caminho, campos, linhas):
    """CSV com ; e BOM, para o Excel em português abrir direto com acentos."""
    with open(caminho, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=campos, delimiter=";", quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(linhas)


def kappa(pares):
    """Kappa de Cohen sobre pares (valor_1, valor_2). Devolve (n, concordancia, p_e, kappa).
    kappa é None quando p_e = 1 (os dois usaram um único e mesmo valor: indefinido)."""
    n = len(pares)
    if n == 0:
        return 0, None, None, None
    p_o = sum(a == b for a, b in pares) / n
    valores = {v for par in pares for v in par}
    p_e = sum((sum(a == v for a, _ in pares) / n) * (sum(b == v for _, b in pares) / n) for v in valores)
    k = None if p_e == 1 else (p_o - p_e) / (1 - p_e)
    return n, p_o, p_e, k


def landis_koch(k):
    if k is None:
        return "indefinido"
    if k <= 0.20:
        return "leve"
    if k <= 0.40:
        return "razoável"
    if k <= 0.60:
        return "moderada"
    if k <= 0.80:
        return "substancial"
    return "quase perfeita"
