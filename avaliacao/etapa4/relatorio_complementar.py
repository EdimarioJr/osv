# -*- coding: utf-8 -*-
"""
Etapa 4, 2.5: monta RESULTADOS_etapa4_complementares.md a partir dos agregados (sem texto de estudante).

Entradas: juiz_<run>_apontamentos.csv / juiz_<run>_respostas.csv (resultados_juiz.py), juiz/<run>/meta.json,
comparacao_execucoes.md (comparar_execucoes.py), momentos_ajuda.md (momentos_ajuda.py), falhas_tutor.md
(falhas_tutor.py) e estatisticas.json (graficos.py api_run1).
Uso: python relatorio_complementar.py   (grava RESULTADOS_etapa4_complementares.md)
"""
import json
import os
import re

import pandas as pd

AQUI = os.path.dirname(os.path.abspath(__file__))
os.chdir(AQUI)
RUNS = ['api_run1', 'api_run2']
SUB = 'run1'  # execução antiga por subagentes usada no TCC


def carregar(run):
    return pd.read_csv('juiz_%s_apontamentos.csv' % run), pd.read_csv('juiz_%s_respostas.csv' % run)


D = {r: carregar(r) for r in RUNS + [SUB, 'run2']}


def pc(k, n):
    return '%d/%d (%.1f%%)' % (k, n, 100.0 * k / n) if n else '—'


def linhas_classificacao(A, R):
    """(rótulo, numerador, denominador) na ordem da tabela."""
    pr = A[A.proc == 'procedente']
    com_v = pr[pr.corrig != 'sem_versao_posterior']
    afirm = A[A.proc != 'nao_se_aplica']
    out = [('**Apontamentos (por apontamento)**', None, None),
           ('Com afirmação de erro', len(afirm), len(A)),
           ('Procedentes (entre os com afirmação)', len(pr), len(afirm)),
           ('Improcedentes (entre os com afirmação)', int((A.proc == 'improcedente').sum()), len(afirm)),
           ('Procedentes corrigidos na versão seguinte', int((pr.corrig == 'sim').sum()), len(pr)),
           ('Procedentes não corrigidos', int((pr.corrig == 'nao').sum()), len(pr)),
           ('Procedentes sem versão posterior', int((pr.corrig == 'sem_versao_posterior').sum()), len(pr)),
           ('Corrigidos entre procedentes com versão posterior', int((com_v.corrig == 'sim').sum()), len(com_v)),
           ('**Respostas (por interação)**', None, None)]
    for modo, nome in ((None, 'todas'), ('ask', 'pontual'), ('review', 'avaliação geral')):
        r = R if modo is None else R[R.modo == modo]
        out += [('Alucinatórias (%s)' % nome, int((r.alucinatoria == 'sim').sum()), len(r)),
                ('Entregam a solução (%s)' % nome, int((r.entrega_solucao == 'sim').sum()), len(r)),
                ('Conceito incorreto (%s)' % nome, int((r.conceito_correto == 'nao').sum()), len(r)),
                ('Conceito não se aplica (%s)' % nome, int((r.conceito_correto == 'nao_se_aplica').sum()), len(r)),
                ('Tipo de ajuda coerente com o pedido (%s)' % nome, int((r.tipo_coerente == 'sim').sum()), len(r))]
    return out


def tabela_iguais(a, b):
    """Vereditos iguais entre duas execuções, por dimensão, nas linhas da tabela principal."""
    Aa, Ra = D[a]; Ab, Rb = D[b]
    Aa = Aa.assign(k=Aa.groupby('id').cumcount()); Ab = Ab.assign(k=Ab.groupby('id').cumcount())
    m = Aa.merge(Ab, on=['id', 'k'], suffixes=('_a', '_b'))
    r = Ra.merge(Rb, on='id', suffixes=('_a', '_b'))
    out = {'ap_proc': (int((m.proc_a == m.proc_b).sum()), len(m)),
           'ap_corrig': (int((m.corrig_a == m.corrig_b).sum()), len(m))}
    for modo, nome in ((None, 'todas'), ('ask', 'pontual'), ('review', 'avaliação geral')):
        x = r if modo is None else r[r.modo_a == modo]
        for c in ('alucinatoria', 'entrega_solucao', 'conceito_correto', 'tipo_coerente'):
            out[(c, nome)] = (int((x[c + '_a'] == x[c + '_b']).sum()), len(x))
    return out


def iguais_da_linha(rot, ig):
    if rot.startswith('**'):
        return ''
    if rot.startswith(('Com afirmação', 'Procedentes (', 'Improcedentes')):
        return pc(*ig['ap_proc'])
    if rot.startswith(('Procedentes corrigidos', 'Procedentes não', 'Procedentes sem', 'Corrigidos')):
        return pc(*ig['ap_corrig'])
    nome = re.search(r'\((.*)\)$', rot).group(1)
    c = ('alucinatoria' if rot.startswith('Alucin') else 'entrega_solucao' if rot.startswith('Entregam') else
         'conceito_correto' if rot.startswith('Conceito') else 'tipo_coerente')
    return pc(*ig[(c, nome)])


def tabela(cols, iguais_de=None):
    L = {c: linhas_classificacao(*D[c]) for c in cols}
    ig = tabela_iguais(*iguais_de) if iguais_de else None
    cab = '| Classificação | ' + ' | '.join(cols) + (' | Vereditos iguais |' if ig else ' |')
    out = [cab, '|' + '---|' * (len(cols) + 1 + bool(ig))]
    for i, (rot, _, _) in enumerate(L[cols[0]]):
        cel = ['' if L[c][i][1] is None else pc(L[c][i][1], L[c][i][2]) for c in cols]
        out.append('| %s | %s |' % (rot, ' | '.join(cel)) + ((' %s |' % iguais_da_linha(rot, ig)) if ig else ''))
    return '\n'.join(out)


def secao_md(arquivo, nivel=1):
    """Corpo de um .md gerado, sem o título, com os cabeçalhos rebaixados `nivel` níveis."""
    t = open(arquivo, encoding='utf-8').read().split('\n')
    t = t[1:] if t and t[0].startswith('# ') else t
    return '\n'.join(('#' * nivel + l) if l.startswith('#') else l for l in t).strip()


meta = {r: json.load(open('juiz/%s/meta.json' % r, encoding='utf-8')) for r in RUNS}
E = json.load(open('estatisticas.json', encoding='utf-8'))
p = []
w = p.append
w('# Etapa 4: resultados complementares\n')
w('Sessão de 16/11/2026, n = 10 (P01 a P10), 70 interações (59 pontuais e 11 avaliações gerais), 446 versões salvas, '
  '84 apontamentos. Sem nenhum texto escrito por estudante: só números, categorias e códigos.\n')

w('## 1. Juiz pela API da Anthropic\n')
m1 = meta['api_run1']
w('| Parâmetro | Valor |\n|---|---|')
w('| Modelo | %s (resposta: %s) |' % (m1['modelo_pedido'], ', '.join(sorted({c[-1]['modelo_resposta'] for c in m1['chamadas'].values()}))))
w('| Prompt de sistema | `prompt_juiz_etapa4.txt`, SHA-256 `%s…` (o mesmo de run1/run2) |' % ', '.join(x[:12] for x in (m1['prompt_sistema_sha256'] if isinstance(m1['prompt_sistema_sha256'], list) else [m1['prompt_sistema_sha256']])))
w('| max_tokens | %s |' % m1['max_tokens'])
w('| Temperatura | padrão da API |')
w('| Raciocínio | %s |' % json.dumps(m1.get('thinking'), ensure_ascii=False))
for r in RUNS:
    ch = meta[r]['chamadas']
    u = [c[-1]['uso'] for c in ch.values()]
    w('| %s | %d chamadas, %d válidas, %d refeitas; entrada %d tokens, saída %d tokens; stop_reason: %s |'
      % (r, sum(len(c) for c in ch.values()), meta[r]['validas'] if isinstance(meta[r].get('validas'), int) else len(meta[r].get('validas', ch)), sum(len(c) - 1 for c in ch.values()),
         sum(x.get('input_tokens', 0) for x in u), sum(x.get('output_tokens', 0) for x in u),
         ', '.join('%s %d' % kv for kv in pd.Series([c[-1]['stop_reason'] for c in ch.values()]).value_counts().items())))
w('')
w('### Tabela: classificação das respostas do tutor na sessão com estudantes (juiz pela API)\n')
w('Colunas como pedido: api_run1, api_run2 e a proporção de vereditos iguais entre as duas. Procedência e corrigido '
  'são por apontamento (n = 84); as demais linhas, por resposta. Vereditos iguais na procedência valem para as três '
  'primeiras linhas; no corrigido, para as quatro seguintes.\n')
w(tabela(RUNS, iguais_de=RUNS))
w('')
w('Intervalos de Wilson (95%%) de api_run1, em estatisticas.json: procedentes corrigidos %s; entrega da solução %s; '
  'improcedentes %s; alucinatórias %s; coerência pedido × oferecido do tutor %s.\n'
  % tuple('%d/%d [%s; %s]' % (v[0], v[1], v[2][0], v[2][1]) for v in
          (E['proporcoes'][k] for k in ('procedentes_corrigidos', 'entrega_solucao', 'improcedentes', 'alucinatorias',
                                        'coerencia_pedido'))))

w('## 2. api_run1 × execução por subagentes (run1)\n')
w('Mesmos prompts e mesmo prompt de sistema; muda o canal (API direta × subagentes do Claude Code). run2 entra só '
  'como referência.\n')
w(tabela(['api_run1', SUB, 'run2'], iguais_de=('api_run1', SUB)))
w('')
w('A coluna de vereditos iguais compara api_run1 com run1. Concordâncias e divergências caso a caso:\n')
w(secao_md('comparacao_execucoes.md', 1))
w('')

w('## 3. Quando e como os estudantes pediram ajuda\n')
w(secao_md('momentos_ajuda.md', 1))
w('')
w('## 4. Falhas do tutor\n')
w(secao_md('falhas_tutor.md', 1))
w('')
w('## 5. Figuras geradas\n')
w('- `fig/momentos_ajuda.pdf`: interações por faixa de 5 min da sessão, por modo (barras lado a lado).')
w('- `fig/ociosidade.pdf`: minutos desde a última versão salva até a pergunta, com linha nos 3 min do convite do bot.')
w('- Regeradas com api_run1 (`python graficos.py api_run1`): `fig/apontamentos.pdf` (agora com a categoria '
  '"improcedente"), `fig/linha_tempo.pdf`, `fig/evolucao_modelos.pdf`, `fig/pedido_oferecido.pdf`, '
  '`fig/modelos_finais.pdf`, `fig/likert_tutor.pdf`, `fig/sus.pdf`.')
open('RESULTADOS_etapa4_complementares.md', 'w', encoding='utf-8').write('\n'.join(p) + '\n')
print('RESULTADOS_etapa4_complementares.md gravado')
