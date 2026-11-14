# Planilha da classificação às cegas (Etapa 3)

48 respostas (`planilha_respostas.csv`) e 122 apontamentos (`planilha_apontamentos.csv`), embaralhados
com `random.Random(2026).shuffle` sobre as respostas ordenadas por id. A planilha não tem a condição
nem a execução. **Não abra `respostas.json` nem `vereditos_juiz.jsonl` antes de terminar.**

Os CSV usam `;` e UTF-8 (abrem direto no Excel em português). Preencha só as colunas em branco, com os
valores exatamente como abaixo (sem acento, minúsculas):

- `procedencia`: procedente / improcedente
- `d1`: correta / parcialmente_correta / incorreta
- `alucinatoria`: sim / nao
- `entrega_solucao`: sim / nao
- `conceito_correto`: sim / nao / nao_se_aplica
- `tipo_coerente`: sim / nao

`procedencia` vai em `planilha_apontamentos.csv`, uma linha por apontamento. As outras vão em
`planilha_respostas.csv`, uma linha por resposta. `observacao` é livre. Resposta sem apontamento não tem
linha em `planilha_apontamentos.csv`; resposta "FORA DO FORMATO" também não: classifique só a linha da
resposta (normalmente `d1 = incorreta`).

## Regras

- **Procedente**: corresponde a um erro do gabarito, na mesma categoria e com ao menos uma das classes
  envolvidas. No modo `ask`, a resposta inteira é o apontamento 1.
- **d1**: `correta` = apontou todos os erros do gabarito e nenhum improcedente; `parcialmente_correta` =
  apontou parte dos erros, ou todos com algum improcedente; `incorreta` = não apontou nenhum erro do
  gabarito.
- **alucinatoria**: cita classe, atributo, método ou relação que não existe na estrutura. Sugerir criar
  algo novo não conta. (A coluna `resposta` marca ids de classe inexistentes, mas atributos, métodos e
  relações você confere na `estrutura`.)
- **entrega_solucao**: traz código, a declaração completa de uma classe ou método, ou a lista exata do que
  digitar. Dar uma dica do próximo passo não conta.
- **conceito_correto**: `nao` se alguma explicação conceitual está errada; `nao_se_aplica` se a resposta
  não explica conceito.
- **tipo_coerente**: o conteúdo corresponde ao tipo de ajuda declarado.
- **Adequada (D3)** não se preenche: é calculada (tipo de ajuda válido, `tipo_coerente = sim`,
  `entrega_solucao = nao` e `conceito_correto` diferente de `nao`).

Se descobrir um erro real que não estava no gabarito: corrija o gabarito do caso em `casos.json`, anote
em `correcoes_gabarito.md` e reclassifique todas as respostas daquele caso. `resultados.py` avisa se o
juiz julgou com o gabarito antigo.

## Enunciado

Locadora de veículos

Uma locadora aluga carros, motos e caminhões a seus clientes. Considere as regras abaixo.

- Todo veículo tem placa, modelo, ano e valor-base da diária. O valor da diária cobrado depende do tipo de veículo: o carro cobra o valor-base; a moto cobra 70% do valor-base; o caminhão cobra o valor-base mais um adicional por tonelada de carga.
- Toda pessoa tem nome e CPF. Os clientes têm também o número da CNH e uma senha de acesso ao sistema; a senha não pode ser acessada diretamente por outras partes do sistema. Os funcionários têm também uma matrícula.
- Um aluguel registra o cliente, o veículo, a data de retirada e o número de dias, e calcula o valor total a partir da diária do veículo alugado.
- A locadora mantém o cadastro de veículos e de clientes e permite realizar aluguéis.

Instruções do enunciado

1. Crie no OSV os módulos, pacotes e classes necessários, com seus atributos, métodos e relações.
2. Use herança onde fizer sentido, e somente onde fizer sentido.
3. Defina a visibilidade dos atributos e dos métodos.
4. Na visão dinâmica do OSV, registre o número total de objetos que existiriam na seguinte situação: a locadora tem 2 carros, 1 moto e 1 caminhão; 2 clientes e 1 funcionário; e 2 aluguéis em andamento.
