# -*- coding: utf-8 -*-
"""
Interface do verificador usada pelos scripts de avaliação (handoff de código v38, seção 4).

    verificar(estrutura: dict) -> list[dict]

estrutura: JSON do projeto no formato do OSV (campo `structure`: modules -> packages ->
           classes, relations, objects).
retorno:   [{"regra": "R-HER-03", "categoria": "heranca", "classes": ["Carro", "Moto"]}, ...]
           Só as regras que contam no desfecho (R-INS, R-HER, R-POL, R-ENC); as
           informativas (R-OUT) ficam de fora. "classes" = NOMES das classes, como no JSON.

As regras ficam em verificador_modelos.py e os parâmetros da tarefa em
config_locadora.json (não alterar depois de congelados; ver README_verificador.md).
"""
import os

import verificador_modelos as V

_CONFIG = V.carregar_config(os.path.join(os.path.dirname(os.path.abspath(__file__)), "config_locadora.json"))


def verificar(estrutura):
    resultado = V.verificar(V.de_osv(estrutura), _CONFIG)
    return [{"regra": a["regra"], "categoria": a["categoria"], "classes": a["elementos"]}
            for a in resultado["achados"] if V._REGRA[a["regra"]][2]]


def verificar_completo(estrutura):
    """Resultado completo do verificador (contagens, reconhecimento, não avaliáveis)."""
    return V.verificar(V.de_osv(estrutura), _CONFIG)
