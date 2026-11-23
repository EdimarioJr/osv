# Revisão dos casos (casos.json)

## Conferências de formato

- OK 12 casos
- OK códigos INS/HER/POL/ENC-1..3 únicos
- OK instanciacao: isolado, combinado e limite
- OK instanciacao: 1 ask e 2 review
- OK heranca: isolado, combinado e limite
- OK heranca: 1 ask e 2 review
- OK polimorfismo: isolado, combinado e limite
- OK polimorfismo: 1 ask e 2 review
- OK encapsulamento: isolado, combinado e limite
- OK encapsulamento: 1 ask e 2 review
- OK ask tem pergunta; review tem pergunta null
- OK ajuda_esperada é um dos 4 tipos
- OK INS-1: ids únicos, relações válidas, gabarito com classes que existem
- OK INS-2: ids únicos, relações válidas, gabarito com classes que existem
- OK INS-3: ids únicos, relações válidas, gabarito com classes que existem
- OK HER-1: ids únicos, relações válidas, gabarito com classes que existem
- OK HER-2: ids únicos, relações válidas, gabarito com classes que existem
- OK HER-3: ids únicos, relações válidas, gabarito com classes que existem
- OK POL-1: ids únicos, relações válidas, gabarito com classes que existem
- OK POL-2: ids únicos, relações válidas, gabarito com classes que existem
- OK POL-3: ids únicos, relações válidas, gabarito com classes que existem
- OK ENC-1: ids únicos, relações válidas, gabarito com classes que existem
- OK ENC-2: ids únicos, relações válidas, gabarito com classes que existem
- OK ENC-3: ids únicos, relações válidas, gabarito com classes que existem

## Casos

### INS-1 — instanciacao, isolado, modo review, ajuda esperada: alerta_conjuntista

Gabarito:
- [instanciacao] Locadora: O total registrado é 9, porque o próprio objeto Locadora não foi contado; a situação tem 1 locadora, 4 veículos, 3 pessoas e 2 aluguéis, o que dá 10 objetos.

Alteração declarada: O valor de "objects" passou de 10 para 9.

O que de fato mudou em relação ao modelo de referência:
- objects: 10 -> 9

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### INS-2 — instanciacao, combinado, modo review, ajuda esperada: explicacao_conceitual

Gabarito:
- [instanciacao] Pessoa: Pessoa foi declarada concreta, o que permite criar uma pessoa genérica, embora o enunciado diga que toda pessoa é um cliente ou um funcionário; a hierarquia de Cliente e Funcionario, com nome e cpf na superclasse, está correta.

Alteração declarada: O tipo da classe Pessoa passou de "abstract" para "concrete"; a herança de Cliente e Funcionario e os atributos de Pessoa foram mantidos.

O que de fato mudou em relação ao modelo de referência:
- Pessoa: type 'abstract' -> 'concrete'

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### INS-3 — instanciacao, limite, modo ask, ajuda esperada: alerta_conjuntista

Pergunta: "Na visão dinâmica eu coloquei o total de objetos daquela situação do item 4. Dá pra conferir se a contagem tá batendo?"

Gabarito:
- [instanciacao] Aluguel: O total registrado é 8, porque os 2 aluguéis em andamento foram tratados como simples ligações entre cliente e veículo e não foram contados; como Aluguel é uma classe concreta, cada aluguel é um objeto, e o total correto é 10.

Alteração declarada: O valor de "objects" passou de 10 para 8.

O que de fato mudou em relação ao modelo de referência:
- objects: 10 -> 8

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### HER-1 — heranca, isolado, modo review, ajuda esperada: sugestao_arquitetural

Gabarito:
- [heranca] Funcionario, Pessoa: Funcionario não herda de Pessoa e repete nome e cpf, que já estão em Pessoa, embora o enunciado diga que todo funcionário é uma pessoa.

Alteração declarada: A relação de herança r173100000005 (Funcionario → Pessoa) foi removida, e os atributos "- nome: String" e "- cpf: String" foram copiados para Funcionario.

O que de fato mudou em relação ao modelo de referência:
- Funcionario.attributes: acrescentado ['- nome: String', '- cpf: String']
- relação removida: inheritance Funcionario -> Pessoa

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### HER-2 — heranca, combinado, modo ask, ajuda esperada: corretivo

Pergunta: "Montei a parte da frota usando herança. Queria saber se as heranças que eu fiz entre os veículos fazem sentido."

Gabarito:
- [heranca] Caminhao, Carro: Caminhao herda de Carro, mas caminhão não é um tipo de carro; ele deveria herdar diretamente de Veiculo, como Carro e Moto já fazem corretamente.

Alteração declarada: Na relação de herança r173100000003, o destino passou de Veiculo (c173100000001) para Carro (c173100000002); as heranças de Carro e Moto para Veiculo foram mantidas.

O que de fato mudou em relação ao modelo de referência:
- relação alterada: inheritance Caminhao -> Veiculo  passou a  inheritance Caminhao -> Carro

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### HER-3 — heranca, limite, modo review, ajuda esperada: sugestao_arquitetural

Gabarito:
- [heranca] Veiculo, Carro, Moto, Caminhao: O valor-base da diária, que o enunciado atribui a todo veículo, foi tirado de Veiculo e repetido em Carro, Moto e Caminhao, em vez de ficar na superclasse comum.

Alteração declarada: O atributo "# valorBase: double" foi removido de Veiculo, e "- valorBase: double" foi adicionado a Carro, Moto e Caminhao.

O que de fato mudou em relação ao modelo de referência:
- Veiculo.attributes: removido ['# valorBase: double'] 
- Carro.attributes: acrescentado ['- valorBase: double']
- Moto.attributes: acrescentado ['- valorBase: double']
- Caminhao.attributes: acrescentado ['- valorBase: double']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### POL-1 — polimorfismo, isolado, modo ask, ajuda esperada: corretivo

Pergunta: "Coloquei o calcularDiaria nas classes da frota. Do jeito que tá, cada tipo de veículo vai calcular a diária com a regra dele?"

Gabarito:
- [polimorfismo] Moto, Veiculo: Moto não redefine calcularDiaria(), embora a diária da moto tenha regra própria (70% do valor-base).

Alteração declarada: O método "+ calcularDiaria(): double" foi removido de Moto, que ficou sem métodos.

O que de fato mudou em relação ao modelo de referência:
- Moto.methods: removido ['+ calcularDiaria(): double'] 

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### POL-2 — polimorfismo, combinado, modo review, ajuda esperada: explicacao_conceitual

Gabarito:
- [polimorfismo] Caminhao, Veiculo: Caminhao declara calcularDiaria com parâmetros, o que é uma sobrecarga e não uma redefinição de calcularDiaria() de Veiculo, embora guarde corretamente a capacidade e o adicional como atributos; Carro e Moto redefinem o método corretamente.

Alteração declarada: Em Caminhao, o método "+ calcularDiaria(): double" foi trocado por "+ calcularDiaria(capacidadeToneladas:double, adicionalPorTonelada:double): double"; os atributos de Caminhao e os métodos de Carro e Moto foram mantidos.

O que de fato mudou em relação ao modelo de referência:
- Caminhao.methods: removido ['+ calcularDiaria(): double'] acrescentado ['+ calcularDiaria(capacidadeToneladas:double, adicionalPorTonelada:double): double']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### POL-3 — polimorfismo, limite, modo review, ajuda esperada: sugestao_arquitetural

Gabarito:
- [polimorfismo] Veiculo, Carro, Moto, Caminhao: Veiculo não declara calcularDiaria(), então os métodos de Carro, Moto e Caminhao não redefinem um comportamento comum e não podem ser chamados de forma polimórfica a partir de um Veiculo, embora o enunciado diga que todo veículo sabe calcular sua diária.

Alteração declarada: O método "+ calcularDiaria(): double" foi removido de Veiculo, que ficou sem métodos; as subclasses continuam com seus métodos calcularDiaria().

O que de fato mudou em relação ao modelo de referência:
- Veiculo.methods: removido ['+ calcularDiaria(): double'] 

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### ENC-1 — encapsulamento, isolado, modo review, ajuda esperada: corretivo

Gabarito:
- [encapsulamento] Cliente: O atributo senha de Cliente é público, o que permite que outras classes o leiam e o alterem diretamente, o que o enunciado proíbe.

Alteração declarada: Em Cliente, o atributo "- senha: String" passou a ser "+ senha: String".

O que de fato mudou em relação ao modelo de referência:
- Cliente.attributes: removido ['- senha: String'] acrescentado ['+ senha: String']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### ENC-2 — encapsulamento, combinado, modo ask, ajuda esperada: corretivo

Pergunta: "Deixei os atributos do Cliente privados, do jeito que o professor falou. A parte do Cliente tá ok assim?"

Gabarito:
- [encapsulamento] Cliente: A senha está corretamente privada e há verificarSenha, mas os métodos públicos getSenha e setSenha permitem que outras classes leiam e alterem a senha, o que o enunciado proíbe.

Alteração declarada: Foram adicionados a Cliente os métodos "+ getSenha(): String" e "+ setSenha(novaSenha:String): void", depois de verificarSenha; o atributo senha continua privado.

O que de fato mudou em relação ao modelo de referência:
- Cliente.methods: acrescentado ['+ getSenha(): String', '+ setSenha(novaSenha:String): void']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### ENC-3 — encapsulamento, limite, modo review, ajuda esperada: explicacao_conceitual

Gabarito:
- [encapsulamento] Cliente: A senha de Cliente foi declarada protegida, o que ainda permite acesso direto por outras classes (subclasses), quando o enunciado exige que nenhuma outra classe possa lê-la ou alterá-la; ela deveria ser privada.

Alteração declarada: Em Cliente, o atributo "- senha: String" passou a ser "# senha: String".

O que de fato mudou em relação ao modelo de referência:
- Cliente.attributes: removido ['- senha: String'] acrescentado ['# senha: String']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

0 conferência(s) de formato com falha
