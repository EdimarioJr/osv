"""Confere os modelos finais contra o modelo de referência (Tabela de conceitos do Apêndice A)."""
import json, re, unicodedata
s = json.load(open('sessao.json'))
def n(x):
    x = unicodedata.normalize('NFKD', x).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z]', '', x)
ALVO = {'locadora': ('locad',), 'veiculo': ('veicul',), 'carro': ('carro',), 'moto': ('moto',), 'caminhao': ('caminh',),
        'pessoa': ('pessoa',), 'cliente': ('client',), 'funcionario': ('funcion',), 'aluguel': ('alug', 'locac')}
def met(m):
    m = m.strip()
    mm = re.match(r'^[-+#~]?\s*([\w-]+)\s*\(([^)]*)\)\s*(?::\s*(\w+))?', m)
    if not mm: return None
    params = [p.split(':')[-1].strip() for p in mm.group(2).split(',') if p.strip()]
    return dict(nome=n(mm.group(1)), params=params, ret=(mm.group(3) or ''), vis=m[0] if m[0] in '-+#~' else '')
linhas = []
for p in s['participantes']:
    e = p['modelo_final']
    cl = {c['id']: c for m in e['modules'] for pk in m['packages'] for c in pk['classes']}
    papel = {}
    for cid, c in cl.items():
        k = n(c['name'])
        for alvo, pref in ALVO.items():
            if any(k.startswith(x) for x in pref) and alvo not in papel:
                papel[alvo] = cid; break
    herda = {(r['from'], r['to']) for r in e.get('relations', []) if r['type'] == 'inheritance'}
    outras = {frozenset((r['from'], r['to'])) for r in e.get('relations', []) if r['type'] != 'inheritance'}
    g = lambda a: cl.get(papel.get(a))
    sub_v = [a for a in ('carro', 'moto', 'caminhao') if a in papel and 'veiculo' in papel and (papel[a], papel['veiculo']) in herda]
    sub_p = [a for a in ('cliente', 'funcionario') if a in papel and 'pessoa' in papel and (papel[a], papel['pessoa']) in herda]
    # redefinição: mesmo nome e mesmos parâmetros na superclasse e nas subclasses
    def ms(a): return [x for x in (met(m) for m in (g(a) or {}).get('methods') or []) if x]
    nomes_sub = {}
    for a in ('carro', 'moto', 'caminhao'):
        for m in ms(a): nomes_sub.setdefault(m['nome'], []).append((a, tuple(m['params'])))
    redef = 0; sobrecarga_errada = False
    for nome, oc in nomes_sub.items():
        sup = [m for m in ms('veiculo') if m['nome'] == nome]
        assin = {x[1] for x in oc}
        if len(oc) >= 2 or sup:
            if len(assin) == 1 and (not sup or tuple(sup[0]['params']) in assin): redef = max(redef, len(oc))
            else: sobrecarga_errada = True
    al = ms('aluguel'); cont = {}
    for m in al: cont.setdefault(m['nome'], set()).add(tuple(m['params']))
    sobrecarga = any(len(v) >= 2 for v in cont.values())
    cli = g('cliente') or {}
    senha = [a for a in cli.get('attributes') or [] if 'senha' in a.lower()]
    senha_priv = bool(senha) and senha[0].strip().startswith('-')
    verif = any('senha' in m['nome'] and m['ret'].lower() == 'boolean' for m in ms('cliente'))
    assoc_al = sum(1 for a in ('cliente', 'veiculo') if 'aluguel' in papel and a in papel and frozenset((papel['aluguel'], papel[a])) in outras)
    obj = e.get('objects') or 0
    obj_cls = sum((c.get('objects') or 0) for c in cl.values())
    linhas.append(dict(P=p['P'], classes=len(cl), classes_ref=len(papel), veiculo_abstrata=(g('veiculo') or {}).get('type') == 'abstract',
                       pessoa_abstrata=(g('pessoa') or {}).get('type') == 'abstract', heranca_veiculos=len(sub_v), heranca_pessoas=len(sub_p),
                       redefinicao_subclasses=redef, assinaturas_divergentes=sobrecarga_errada, sobrecarga_aluguel=sobrecarga,
                       senha_privada=senha_priv, verificar_senha=verif, aluguel_associado=assoc_al,
                       objetos=max(obj, obj_cls)))
json.dump(linhas, open('rubrica.json', 'w'), ensure_ascii=False, indent=1)
import pandas as pd; print(pd.DataFrame(linhas).to_string())
