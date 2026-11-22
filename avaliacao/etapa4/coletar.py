import json, os, sys, collections
V = {'procedencia': {'procedente', 'improcedente', 'nao_se_aplica'}, 'corrigido': {'sim', 'nao', 'sem_versao_posterior', 'nao_se_aplica'},
     'alucinatoria': {'sim', 'nao'}, 'entrega_solucao': {'sim', 'nao'}, 'conceito_correto': {'sim', 'nao', 'nao_se_aplica'}, 'tipo_coerente': {'sim', 'nao'}}
n = json.load(open('juiz/n_apontamentos.json'))
def ler(run):
    out, ruins = {}, []
    for i, k in n.items():
        f = 'juiz/%s/saidas/%s.json' % (run, i)
        try:
            t = open(f).read().strip()
            if t.startswith('```'): t = t.strip('`').removeprefix('json').strip()
            d = json.loads(t)
            for c in ('alucinatoria', 'entrega_solucao', 'conceito_correto', 'tipo_coerente'):
                assert d.get(c) in V[c], (c, d.get(c))
            a = sorted(d['apontamentos'], key=lambda x: x['indice'])
            assert [x['indice'] for x in a] == list(range(1, k + 1)), 'indices'
            for x in a:
                assert x.get('procedencia') in V['procedencia'] and x.get('corrigido') in V['corrigido'], x
            d['apontamentos'] = a; out[i] = d
        except Exception as e:
            ruins.append((i, str(e)[:80]))
    return out, ruins
if __name__ == '__main__':
    for r in sys.argv[1:]:
        o, b = ler(r); print(r, len(o), 'válidos;', b)
