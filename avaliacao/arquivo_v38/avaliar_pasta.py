# -*- coding: utf-8 -*-
"""Aplica o verificador a uma pasta de modelos (JSON) já anonimizados e gera um CSV.
O CSV NÃO contém grupo nem identificação do participante: a ligação com o grupo é feita só na análise estatística.

Uso: python avaliar_pasta.py pasta_modelos/ [config_locadora.json] > resultado_modelos.csv
"""
import csv, glob, json, os, sys
import verificador_modelos as V

def main(pasta, config="config_locadora.json"):
    cfg = V.carregar_config(config)
    w = csv.writer(sys.stdout, lineterminator="\n")
    w.writerow(["modelo", "versao_regras", "erros_total", "instanciacao", "heranca", "polimorfismo", "encapsulamento",
                "n_classes", "erros_por_classe", "reconhecimento", "nao_avaliaveis"])
    for caminho in sorted(glob.glob(os.path.join(pasta, "*.json"))):
        with open(caminho, encoding="utf-8") as f:
            dados = json.load(f)
        modelo = dados if isinstance(dados.get("classes"), dict) and "heranca" in dados else V.de_osv(dados)
        r = V.verificar(modelo, cfg)
        c = r["erros_por_categoria"]
        w.writerow([os.path.splitext(os.path.basename(caminho))[0], r["versao_regras"], r["erros_total"], c["instanciacao"], c["heranca"],
                    c["polimorfismo"], c["encapsulamento"], r["n_classes"], r["erros_por_classe"], r["reconhecimento"],
                    " | ".join(r["nao_avaliaveis"])])

if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1], *(sys.argv[2:3]))
