import json, hashlib, os
s = json.load(open('sessao.json'))
enun = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'enunciado.txt'), encoding='utf-8').read().strip()
sis = open('prompt_juiz_etapa4.txt', encoding='utf-8').read().strip()
print('SHA', hashlib.sha256(sis.encode()).hexdigest())
def classes(e): return {c['id']: c for m in e.get('modules', []) for p in m.get('packages', []) for c in p.get('classes', [])}
def aps(x):
    r = x['resposta']
    if x['modo'] == 'review':
        return [dict(indice=i + 1, categoria=f.get('category'), tipo=f.get('feedbackType'), classes=f.get('affectedClassIds') or [],
                     texto=f.get('description', '') + ('\nComo avançar: ' + f['hint'] if f.get('hint') else '')) for i, f in enumerate(r.get('findings') or [])]
    return [dict(indice=1, categoria=r.get('questionCategory'), tipo=r.get('feedbackType'), classes=r.get('affectedClassIds') or [], texto=r.get('answer', ''))]
os.makedirs('juiz/prompts', exist_ok=True)
meta = {}
for x in s['interacoes']:
    mapa = classes(x['estrutura']); a = aps(x)
    resp = {'modo': x['modo']}
    if x['modo'] == 'ask': resp['pergunta_do_estudante'] = x['pergunta']
    else: resp['resumo'] = x['resposta'].get('summary', '')
    resp['apontamentos'] = [{'indice': k['indice'], 'categoria': k['categoria'], 'tipo_de_ajuda_declarado': k['tipo'],
                             'classes_citadas': [{'id': i, 'nome': mapa[i]['name'] if i in mapa else '(id inexistente na estrutura)'} for i in k['classes']],
                             'texto': k['texto']} for k in a]
    final = json.dumps(x['modelo_final'], ensure_ascii=False, indent=1) if x['modelo_final'] else '(não houve salvamento depois da resposta)'
    u = ('ENUNCIADO DA TAREFA:\n%s\n\nESTRUTURA DO MODELO DO ESTUDANTE NO MOMENTO DA RESPOSTA (JSON):\n%s\n\n'
         'MODELO FINAL DO ESTUDANTE (JSON):\n%s\n\nRESPOSTA DO TUTOR (apontamentos numerados):\n%s') % (
        enun, json.dumps(x['estrutura'], ensure_ascii=False, indent=1), final, json.dumps(resp, ensure_ascii=False, indent=1))
    open('juiz/prompts/%s.txt' % x['id'], 'w', encoding='utf-8').write(
        '=== INSTRUÇÕES (prompt de sistema do juiz) ===\n%s\n\n=== ENTRADA (prompt de usuário) ===\n%s\n\n=== SAÍDA ===\nResponda SOMENTE com o JSON pedido acima.\n' % (sis, u))
    meta[x['id']] = len(a)
json.dump(meta, open('juiz/n_apontamentos.json', 'w'))
print(len(meta), sum(meta.values()))
