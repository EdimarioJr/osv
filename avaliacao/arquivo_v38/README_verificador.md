# Verificador objetivo de modelos orientados a objetos

Programa que conta, **por regras fixas e sem julgamento humano**, os erros conceituais de um modelo feito no OSV
(tarefa "Locadora de veículos") e classifica, também de forma automática, as respostas do tutor.

- **Determinístico:** a mesma entrada produz sempre a mesma saída (sem LLM, sem aleatoriedade).
- **Cego ao grupo:** só recebe a estrutura do projeto (JSON), sem nome e sem grupo.
- **Repetível:** regras numeradas (`REGRAS` em `verificador_modelos.py`) e parâmetros da tarefa em `config_locadora.json`.
- Python 3.8+, **sem dependências externas**.

## Arquivos
| Arquivo | Para quê |
|---|---|
| `verificador_modelos.py` | Regras R-INS, R-HER, R-POL, R-ENC (contam) e R-OUT (informativas); classificação das respostas do tutor |
| `config_locadora.json` | Parâmetros da tarefa: objetos aceitáveis (9 ou 10), classes de referência e sinônimos, hierarquias, atributos sensíveis |
| `avaliar_pasta.py` | Aplica o verificador a uma pasta de modelos anonimizados e gera CSV (sem grupo) |
| `avaliar_logs.py` | Classifica as respostas do tutor (procedente, improcedente, D2, D3) e calcula corrigido/seguido pelo histórico de versões |
| `testes_verificador.py` | 42 testes com modelos sintéticos de erro conhecido |

## Uso
```
python testes_verificador.py                                   # deve terminar com "0 teste(s) com falha"
python avaliar_pasta.py pasta_modelos/ config_locadora.json > resultado_modelos.csv
python avaliar_logs.py interacoes.json versoes.json config_locadora.json > resultado_respostas.csv
```

## Congelar antes da coleta (pré-registro)
1. Rode os testes. 2. Registre a impressão digital das regras e da configuração e anote-a no trabalho:
```
sha256sum verificador_modelos.py config_locadora.json avaliar_pasta.py avaliar_logs.py
```
3. Não altere esses arquivos até o fim da análise. Qualquer mudança exige nova versão (`VERSAO_REGRAS`) e novo registro.

## O que ainda precisa ser conferido com o OSV real (suposições)
O formato de entrada foi **assumido** a partir do que o trabalho descreve (campo `structure` com módulos, pacotes, classes com `type`,
atributos e métodos, pares de herança em `RelationModel` e contador `objects`). A função `de_osv()` converte o JSON do OSV em um
modelo interno e é tolerante a variações, mas **deve ser conferida com uma exportação real**:
1. Exporte o `structure` de um projeto de teste e rode `python verificador_modelos.py exportacao.json`.
2. Confira se classes, atributos, métodos, herança, associação, contador de objetos e **visibilidade** foram lidos (as chaves
   `visibility`/`visibilidade` precisam existir; sem elas, o encapsulamento é marcado como "não avaliável").
3. Se alguma chave for diferente, ajuste somente `de_osv()`. As regras não mudam.

## Limitações (declaradas no trabalho)
- Só conta o que as regras decidem; erros fora delas não aparecem.
- Instanciação: o OSV tem um contador de objetos global, então só se avaliam o total (R-INS-01) e o padrão "uma classe por instância" (R-INS-02).
- As regras coincidem com os critérios da base de conhecimento do tutor, o que pode favorecer o grupo com tutor.
- Nomes de classes fora da lista de sinônimos não são reconhecidos (a taxa de reconhecimento é reportada).
- D2 (alucinatória, diretiva) e D3 são aproximações objetivas, não substituem julgamento pedagógico.

## Origem das regras (precedentes na literatura, conferidos nos textos)
| Regras | Precedente |
|---|---|
| R-HER-01 (ciclo de herança) | Restrição UML `Classifier::no_cycles_in_generalization`: generalizações dirigidas e acíclicas (OMG) |
| R-HER-02 (herança fora da hierarquia/invertida) | Defeito "setas de herança invertidas" (Rowe e Hasker, 2008). O UMLint só o verifica com 3+ classes, pois com 2 exigiria conhecimento do domínio (Hasker e Rowe, 2011); aqui a configuração da tarefa supre esse conhecimento |
| R-ENC-01, R-ENC-03 (atributos públicos) | Atributos públicos como defeito provável (Rowe e Hasker, 2008); verificação do UMLint (Hasker e Rowe, 2011; Hasker, Rosene e Reid, 2012) |
| R-POL-03 | Operações duplicadas fora de herança indicam baixa coesão (Rowe e Hasker, 2008); especializada no método da diária |
| R-INS-01, R-HER-03, R-POL-01, R-POL-02, R-OUT-02 (regras da tarefa) | Verificações escolhidas pelo instrutor por exercício (Rowe e Hasker, 2008; Hasker e Rowe, 2011; Striewe e Goedicke, 2011); solução de referência (Hasker, 2011; Bian et al., 2019) |
| R-INS-02, R-HER-04, R-ENC-02, R-OUT-01, R-OUT-03 | Sem precedente direto; derivadas das categorias de Gutiérrez et al. (2022) e Menolli e Strik (2025) |

**Atenção:** os verificadores da literatura foram concebidos como apoio ao estudante e ao professor, não como medida de desfecho de pesquisa
(o UMLint admite que a correção depende de revisão cuidadosa). A validação deste programa se limita aos testes com erros conhecidos
e à conferência do adaptador com os contadores do OSV; **ele não foi comparado com avaliadores humanos**, e seus resultados devem ser
descritos como indicativos.
