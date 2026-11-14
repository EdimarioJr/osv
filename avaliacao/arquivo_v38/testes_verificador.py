# -*- coding: utf-8 -*-
"""Testes do verificador com modelos sintéticos de erro conhecido (gabarito por construção)."""
import copy, json, sys
import verificador_modelos as V

cfg = V.carregar_config('config_locadora.json')

def cls(nome, tipo='concrete', attrs=(), metodos=()):
    return {'nome': nome, 'tipo': tipo,
            'atributos': [{'nome': n, 'tipo': 'String', 'visibilidade': v} for n, v in attrs],
            'metodos': [{'nome': m, 'parametros': p, 'retorno': 'double', 'visibilidade': 'public'} for m, p in metodos]}

def modelo_correto():
    return {'classes': {
        'v': cls('Veiculo', 'abstract', [('placa', 'private'), ('modelo', 'private'), ('ano', 'private'), ('valorBase', 'protected')], [('calcularDiaria', ['dias:int'])]),
        'c': cls('Carro', 'concrete', [], [('calcularDiaria', ['dias:int'])]),
        'm': cls('Moto', 'concrete', [], [('calcularDiaria', ['dias:int'])]),
        'k': cls('Caminhao', 'concrete', [('adicionalTonelada', 'private')], [('calcularDiaria', ['dias:int'])]),
        'p': cls('Pessoa', 'abstract', [('nome', 'private'), ('cpf', 'private')]),
        'cl': cls('Cliente', 'concrete', [('cnh', 'private'), ('senha', 'private')]),
        'f': cls('Funcionario', 'concrete', [('matricula', 'private')]),
        'a': cls('Aluguel', 'concrete', [('diasAluguel', 'private'), ('dataRetirada', 'private')]),
    }, 'heranca': [('c', 'v'), ('m', 'v'), ('k', 'v'), ('cl', 'p'), ('f', 'p')],
       'associacoes': [('a', 'cl'), ('a', 'v')], 'objetos': 9, 'tem_visibilidade': True}

falhas = []
def checa(nome, cond, extra=''):
    print(('OK    ' if cond else 'FALHA ') + nome + (' ' + extra if (extra and not cond) else ''))
    if not cond: falhas.append(nome)

def regras(r): return sorted(a['regra'] for a in r['achados'])

# 0. modelo correto: zero erros, nenhum não avaliável
r = V.verificar(modelo_correto(), cfg)
checa('modelo correto: 0 erros', r['erros_total'] == 0, str(regras(r)))
checa('modelo correto: 8/8 classes reconhecidas', r['reconhecimento'] == '8/8')
checa('modelo correto: nada não avaliável', r['nao_avaliaveis'] == [])

# 1. cada erro plantado dispara exatamente a regra esperada
def planta(descricao, mut, esperado):
    m = modelo_correto(); mut(m)
    r = V.verificar(m, cfg)
    checa(f'{descricao} -> {esperado}', regras(r) == sorted(esperado), 'obtido: ' + str(regras(r)))

planta('contador de objetos 7', lambda m: m.update(objetos=7), ['R-INS-01'])
planta('contador de objetos 10 (aceitável)', lambda m: m.update(objetos=10), [])
def uma_classe_por_instancia(m):
    m['classes']['c1'] = cls('Carro1', 'concrete', [('placa', 'private')]); m['classes']['c2'] = cls('Carro2', 'concrete', [('placa', 'private')])
planta('Carro1/Carro2 com mesmos atributos', uma_classe_por_instancia, ['R-INS-02'])
planta('classe herda de si mesma', lambda m: m['heranca'].append(('c', 'c')), ['R-HER-01'])
planta('herança mútua Carro<->Veiculo', lambda m: m['heranca'].append(('v', 'c')), ['R-HER-01', 'R-HER-02'])
planta('Cliente herda de Veiculo', lambda m: m['heranca'].append(('cl', 'v')), ['R-HER-02'])
planta('Aluguel herda de Cliente', lambda m: m['heranca'].append(('a', 'cl')), ['R-HER-02'])
planta('Carro/Moto/Caminhao sem superclasse', lambda m: m.update(heranca=[('cl', 'p'), ('f', 'p')]), ['R-HER-03'])
planta('Cliente/Funcionario sem superclasse', lambda m: m.update(heranca=[('c', 'v'), ('m', 'v'), ('k', 'v')]), ['R-HER-03'])
planta('atributo redeclarado na subclasse', lambda m: m['classes']['c']['atributos'].append({'nome': 'placa', 'tipo': 'String', 'visibilidade': 'private'}), ['R-HER-04'])
planta('Moto sem método de diária', lambda m: m['classes']['m'].update(metodos=[]), ['R-POL-01'])
planta('Caminhao com sobrecarga de diária', lambda m: m['classes']['k'].update(metodos=[{'nome': 'calcularDiaria', 'parametros': ['dias:int', 'carga:double'], 'retorno': 'double', 'visibilidade': 'public'}]), ['R-POL-02'])
def diaria_sem_hierarquia(m):
    m['classes']['x'] = cls('Reserva', 'concrete', [], [('calcularDiaria', ['dias:int'])])
    m['classes']['y'] = cls('Cliente2', 'concrete', [], [('calcularDiaria', ['dias:int'])])
planta('diária repetida em classes sem hierarquia', diaria_sem_hierarquia, ['R-POL-03'])
planta('CPF público', lambda m: m['classes']['p']['atributos'].__setitem__(1, {'nome': 'cpf', 'tipo': 'String', 'visibilidade': 'public'}), ['R-ENC-01'])
planta('senha pública (e todos públicos em Cliente)', lambda m: m['classes']['cl'].update(atributos=[{'nome': 'cnh', 'tipo': 'S', 'visibilidade': 'public'}, {'nome': 'senha', 'tipo': 'S', 'visibilidade': 'public'}]), ['R-ENC-01', 'R-ENC-01', 'R-ENC-03'])
planta('atributo sem visibilidade', lambda m: m['classes']['f']['atributos'].__setitem__(0, {'nome': 'matricula', 'tipo': 'String', 'visibilidade': None}), ['R-ENC-02'])

# 2. informativos não contam no desfecho
m = modelo_correto(); m['classes']['v']['tipo'] = 'concrete'; m['associacoes'] = []
r = V.verificar(m, cfg)
checa('informativos (concreta, associação ausente) não contam', r['erros_total'] == 0 and len(r['informativos']) == 3, str(r['informativos']))
m = modelo_correto(); del m['classes']['f']; m['heranca'].remove(('f', 'p'))
r = V.verificar(m, cfg)
checa('classe ausente é informativa, não erro', r['erros_total'] == 0 and r['reconhecimento'] == '7/8')

# 3. não avaliável quando não há visibilidade
m = modelo_correto()
for c in m['classes'].values():
    for a in c['atributos']: a['visibilidade'] = None
m['tem_visibilidade'] = False
r = V.verificar(m, cfg)
checa('sem campo de visibilidade: encapsulamento não avaliável', any('R-ENC' in x for x in r['nao_avaliaveis']) and r['erros_por_categoria']['encapsulamento'] == 0)

# 4. determinismo e independência de ordem
a = V.verificar(modelo_correto(), cfg); b = V.verificar(modelo_correto(), cfg)
checa('determinismo: duas execuções idênticas', json.dumps(a, sort_keys=True) == json.dumps(b, sort_keys=True))
m = modelo_correto(); m['heranca'].append(('cl', 'v')); m['classes']['c']['atributos'].append({'nome': 'placa', 'tipo': 'S', 'visibilidade': 'private'})
x = V.verificar(m, cfg); m2 = copy.deepcopy(m); m2['heranca'].reverse(); m2['classes'] = dict(reversed(list(m2['classes'].items())))
y = V.verificar(m2, cfg)
checa('independe da ordem dos elementos', x['erros_total'] == y['erros_total'] and regras(x) == regras(y))

# 5. nomes diferentes (sinônimos e acentos) reconhecidos
m = modelo_correto(); m['classes']['v']['nome'] = 'Veículo'; m['classes']['k']['nome'] = 'Caminhão'; m['classes']['a']['nome'] = 'Locação'
r = V.verificar(m, cfg)
checa('acentos e sinônimos reconhecidos', r['reconhecimento'] == '8/8' and r['erros_total'] == 0, r['reconhecimento'])

# 6. respostas do tutor
m = modelo_correto(); m['classes']['p']['atributos'][1]['visibilidade'] = 'public'
res = V.verificar(m, cfg)
proc = V.classificar_apontamento({'category': 'encapsulamento', 'affectedClassIds': ['p']}, res)
improc = V.classificar_apontamento({'category': 'heranca', 'affectedClassIds': ['c']}, res)
ncl = V.classificar_apontamento({'questionCategory': None}, res)
checa('apontamento correto é procedente', proc == 'procedente')
checa('apontamento sobre elemento correto é improcedente', improc == 'improcedente')
checa('pergunta sem categoria é não classificável', ncl == 'nao_classificavel')
saida_ok = {'findings': [{'category': 'encapsulamento', 'feedbackType': 'corretivo', 'affectedClassIds': ['p'], 'description': 'O atributo `cpf` de `Pessoa` está público.'}]}
av = V.avaliar_revisao(saida_ok, m, res)
checa('revisão que acerta tudo: D1 correta, D3 adequada', av['d1'] == 'correta' and av['apontamentos'][0]['d3'] == 'adequada', str(av))
saida_ruim = {'findings': [{'category': 'heranca', 'feedbackType': 'corretivo', 'affectedClassIds': ['c'], 'description': 'Erro em `Carrinho`.\n```java\nclass Carro extends Veiculo {}\n```'}]}
av = V.avaliar_revisao(saida_ruim, m, res)
ap = av['apontamentos'][0]
checa('revisão errada: D1 incorreta, improcedente, alucinatória e diretiva', av['d1'] == 'incorreta' and ap['classificacao'] == 'improcedente'
      and ap['sinalizadores']['alucinatoria'] and ap['sinalizadores']['excessivamente_diretiva'] and ap['d3'] == 'inadequada', str(av))
saida_parcial = {'findings': [{'category': 'encapsulamento', 'feedbackType': 'corretivo', 'affectedClassIds': ['p'], 'description': 'ok `cpf`'},
                              {'category': 'heranca', 'feedbackType': 'corretivo', 'affectedClassIds': ['c'], 'description': 'falso alarme'}]}
check = V.avaliar_revisao(saida_parcial, m, res)
checa('acerta mas com falso alarme: D1 parcialmente correta', check['d1'] == 'parcialmente_correta' and check['improcedentes'] == 1)
m_limpo = modelo_correto(); r_limpo = V.verificar(m_limpo, cfg)
checa('modelo limpo sem apontamentos: D1 correta', V.avaliar_revisao({'findings': []}, m_limpo, r_limpo)['d1'] == 'correta')
checa('modelo limpo com alarme falso: D1 incorreta', V.avaliar_revisao(saida_ruim, m_limpo, r_limpo)['d1'] == 'incorreta')

# 7. acompanhamento por versões
depois = copy.deepcopy(m); depois['classes']['p']['atributos'][1]['visibilidade'] = 'private'
ach = res['achados'][0]
checa('apontamento procedente corrigido na versão seguinte', V.corrigido(ach, depois, cfg))
checa('apontamento não corrigido quando o erro persiste', not V.corrigido(ach, m, cfg))
alt = copy.deepcopy(m); alt['classes']['c']['atributos'].append({'nome': 'x', 'tipo': 'S', 'visibilidade': 'private'})
checa('improcedente seguido: classe citada foi alterada', V.elemento_alterado(['c'], m, alt))
checa('improcedente não seguido: classe citada intacta', not V.elemento_alterado(['c'], m, copy.deepcopy(m)))

# 8. adaptador a um JSON no estilo do OSV (chaves assumidas)
osv = {'objects': 9, 'modules': [{'name': 'Locadora', 'packages': [{'name': 'Frota', 'classes': [
    {'id': '1', 'name': 'Veiculo', 'type': 'abstract', 'attributes': ['- placa:String', '# valorBase:double'], 'methods': ['+ calcularDiaria(dias:int):double']},
    {'id': '2', 'name': 'Carro', 'type': 'concrete', 'attributes': [], 'methods': ['+ calcularDiaria(dias:int):double']}]}]}],
    'relations': [{'type': 'inheritance', 'subclass': '2', 'superclass': '1'}]}
mo = V.de_osv(osv)
checa('adaptador: 2 classes, 1 herança, objetos=9, visibilidade detectada', len(mo['classes']) == 2 and mo['heranca'] == [('2', '1')] and mo['objetos'] == 9 and mo['tem_visibilidade'])

# 9. avaliação em lote dos registros do tutor, com histórico de versões
import avaliar_logs as L
base = modelo_correto(); base['classes']['p']['atributos'][1]['visibilidade'] = 'public'         # erro: CPF público
corrigida = copy.deepcopy(base); corrigida['classes']['p']['atributos'][1]['visibilidade'] = 'private'
alterada = copy.deepcopy(base); alterada['classes']['c']['atributos'].append({'nome': 'x', 'tipo': 'S', 'visibilidade': 'private'})
inter = [
    {'id': 1, 'participante': 'P01', 'mode': 'review', 'createdAt': '2026-11-20T10:00:00', 'structureSnapshot': base,
     'response': {'findings': [{'category': 'encapsulamento', 'feedbackType': 'corretivo', 'affectedClassIds': ['p'], 'description': 'O atributo `cpf` está público.'}]}},
    {'id': 2, 'participante': 'P02', 'mode': 'ask', 'createdAt': '2026-11-20T10:05:00', 'structureSnapshot': base,
     'response': {'feedbackType': 'corretivo', 'questionCategory': 'heranca', 'affectedClassIds': ['c'], 'answer': 'Carro herda errado.'}},
    {'id': 3, 'participante' if False else 'participante': 'P02', 'mode': 'ask', 'createdAt': '2026-11-20T10:06:00', 'structureSnapshot': base,
     'response': {'feedbackType': 'explicacao_conceitual', 'questionCategory': None, 'affectedClassIds': None, 'answer': 'Herança é uma relação do tipo é-um.'}}]
versoes = {'P01': [{'timestamp': '2026-11-20T10:03:00', 'structure': corrigida}],
           'P02': [{'timestamp': '2026-11-20T10:08:00', 'structure': alterada}]}
linhas = L.avaliar_interacoes(inter, versoes, cfg)
r = L.resumo(linhas)
checa('lote: 3 apontamentos (1 procedente, 1 improcedente, 1 não classificável)', (r['apontamentos'], r['procedentes'], r['improcedentes'], r['nao_classificaveis']) == (3, 1, 1, 1), str(r))
checa('lote: procedente corrigido na versão seguinte', r['procedentes_corrigidos'] == 1, str(r))
checa('lote: improcedente seguido (classe alterada)', r['improcedentes_seguidos'] == 1, str(r))
checa('lote: resultado idêntico em duas execuções', json.dumps(L.avaliar_interacoes(inter, versoes, cfg), sort_keys=True) == json.dumps(linhas, sort_keys=True))

print('\n%d teste(s) com falha' % len(falhas)); sys.exit(1 if falhas else 0)
