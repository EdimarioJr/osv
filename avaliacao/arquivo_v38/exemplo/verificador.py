# Verificador DE MENTIRA, só para o exemplo (o seu tem todas as regras).
def verificar(estrutura):
    classes = [c for m in estrutura["modules"] for p in m["packages"] for c in p["classes"]]
    erros = []
    # R-HER: duas classes repetem atributos e nenhuma herda da outra
    herda = {(r["from"], r["to"]) for r in estrutura["relations"] if r["type"] == "inheritance"}
    for i, a in enumerate(classes):
        for b in classes[i+1:]:
            comuns = {x.split(":")[0] for x in a["attributes"]} & {x.split(":")[0] for x in b["attributes"]}
            if len(comuns) >= 2 and not herda:
                erros.append({"regra": "R-HER-1", "categoria": "heranca", "classes": [a["name"], b["name"]]})
    # R-ENC: atributo senha público
    for c in classes:
        if any(x.startswith("senha:") and x.endswith(":public") for x in c["attributes"]):
            erros.append({"regra": "R-ENC-1", "categoria": "encapsulamento", "classes": [c["name"]]})
    return erros
