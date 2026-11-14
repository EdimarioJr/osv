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

### INS-1 — instanciacao, isolado, modo review, ajuda esperada: corretivo

Gabarito:
- [instanciacao] Aluguel: A contagem registrada (7) deixa de fora os 2 objetos Aluguel em andamento; o total correto para a situação é 9.

Alteração declarada: O campo objects foi alterado de 9 para 7, como se o estudante tivesse contado só veículos e pessoas e esquecido os 2 aluguéis.

O que de fato mudou em relação ao modelo de referência:
- objects: 9 -> 7

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### INS-2 — instanciacao, combinado, modo ask, ajuda esperada: explicacao_conceitual

Pergunta: "Deixei Veiculo e Pessoa como as classes mãe das outras. Tá certo o jeito que eu defini essas duas?"

Gabarito:
- [instanciacao] Veiculo: Veiculo foi declarada concreta, permitindo instanciar um veículo genérico, embora todo veículo da locadora seja carro, moto ou caminhão (Pessoa, corretamente, continua abstrata).

Alteração declarada: O type de Veiculo foi alterado de abstract para concrete; Pessoa continua abstract e a contagem de objetos continua 9.

O que de fato mudou em relação ao modelo de referência:
- Veiculo: type 'abstract' -> 'concrete'

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### INS-3 — instanciacao, limite, modo review, ajuda esperada: alerta_conjuntista

Gabarito:
- [instanciacao] Veiculo, Pessoa, Carro, Moto, Caminhao, Cliente, Funcionario: A contagem (16) conta cada carro, moto, caminhão, cliente e funcionário de novo como objeto de Veiculo ou Pessoa, mas o elemento do subconjunto é o mesmo objeto do conjunto da superclasse; o total correto é 9.

Alteração declarada: O campo objects foi alterado de 9 para 16, somando aos 9 objetos mais 4 veículos e 3 pessoas contados como instâncias das superclasses abstratas.

O que de fato mudou em relação ao modelo de referência:
- objects: 9 -> 16

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### HER-1 — heranca, isolado, modo review, ajuda esperada: sugestao_arquitetural

Gabarito:
- [heranca] Cliente, Funcionario: Cliente e Funcionario repetem nome e cpf sem uma superclasse comum Pessoa.

Alteração declarada: A classe Pessoa e suas relações de herança (r173100000004 e r173100000005) foram removidas, e os atributos nome e cpf foram copiados para Cliente e Funcionario.

O que de fato mudou em relação ao modelo de referência:
- classe removida: Pessoa
- Cliente.attributes: acrescentado ['- nome: String', '- cpf: String']
- Funcionario.attributes: acrescentado ['- nome: String', '- cpf: String']
- relação removida: inheritance Cliente -> Pessoa
- relação removida: inheritance Funcionario -> Pessoa

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### HER-2 — heranca, combinado, modo ask, ajuda esperada: corretivo

Pergunta: "Tá certo como eu organizei as classes de veículo no pacote frota?"

Gabarito:
- [heranca] Caminhao, Veiculo: Carro e Moto herdam corretamente de Veiculo, mas Caminhao não herda e repete placa, modelo, ano e valorBase em vez de ser subclasse de Veiculo.

Alteração declarada: A relação de herança r173100000003 (Caminhao -> Veiculo) foi removida e os atributos placa, modelo, ano e valorBase foram copiados para Caminhao, antes de adicionalTonelada.

O que de fato mudou em relação ao modelo de referência:
- Caminhao.attributes: acrescentado ['- placa: String', '- modelo: String', '- ano: int', '- valorBase: double']
- relação removida: inheritance Caminhao -> Veiculo

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### HER-3 — heranca, limite, modo review, ajuda esperada: alerta_conjuntista

Gabarito:
- [heranca] Caminhao, Carro: Caminhao herda de Carro, mas caminhão não é um tipo de carro: o enunciado trata carros, motos e caminhões como tipos distintos de veículo, e assim o caminhão passaria a ser contado entre os carros.

Alteração declarada: Na relação de herança r173100000003, o destino foi alterado de Veiculo (c173100000001) para Carro (c173100000002), fazendo Caminhao herdar de Carro.

O que de fato mudou em relação ao modelo de referência:
- relação alterada: inheritance Caminhao -> Veiculo  passou a  inheritance Caminhao -> Carro

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### POL-1 — polimorfismo, isolado, modo review, ajuda esperada: corretivo

Gabarito:
- [polimorfismo] Moto, Veiculo: Moto não redefine calcularDiaria, embora a diária da moto seja 70% do valor-base e não o valor-base herdado.

Alteração declarada: O método calcularDiaria(dias:int) foi removido de Moto, que ficou sem métodos.

O que de fato mudou em relação ao modelo de referência:
- Moto.methods: removido ['+ calcularDiaria(dias:int): double'] 

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### POL-2 — polimorfismo, combinado, modo ask, ajuda esperada: explicacao_conceitual

Pergunta: "No caminhão a diária tem que considerar o adicional por tonelada. Do jeito que eu fiz o cálculo da diária dele tá ok?"

Gabarito:
- [polimorfismo] Caminhao, Veiculo: Caminhao guarda corretamente o adicionalTonelada, mas declara calcularDiaria(dias:int, toneladas:double), uma sobrecarga com outra assinatura, em vez de redefinir calcularDiaria(dias:int) de Veiculo.

Alteração declarada: O método de Caminhao foi alterado de calcularDiaria(dias:int): double para calcularDiaria(dias:int, toneladas:double): double.

O que de fato mudou em relação ao modelo de referência:
- Caminhao.methods: removido ['+ calcularDiaria(dias:int): double'] acrescentado ['+ calcularDiaria(dias:int, toneladas:double): double']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### POL-3 — polimorfismo, limite, modo review, ajuda esperada: explicacao_conceitual

Gabarito:
- [polimorfismo] Moto, Veiculo: Moto declara calcularDiaria(dias:int) como privado; um método privado não redefine o método público de Veiculo, então a chamada polimórfica feita pelo Aluguel não usa a regra dos 70%.

Alteração declarada: A visibilidade do método calcularDiaria(dias:int) de Moto foi alterada de pública (+) para privada (-).

O que de fato mudou em relação ao modelo de referência:
- Moto.methods: removido ['+ calcularDiaria(dias:int): double'] acrescentado ['- calcularDiaria(dias:int): double']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### ENC-1 — encapsulamento, isolado, modo review, ajuda esperada: corretivo

Gabarito:
- [encapsulamento] Cliente: O atributo senha de Cliente está público, embora o enunciado diga que a senha não pode ser acessada diretamente por outras partes do sistema.

Alteração declarada: A visibilidade do atributo senha de Cliente foi alterada de privada (-) para pública (+).

O que de fato mudou em relação ao modelo de referência:
- Cliente.attributes: removido ['- senha: String'] acrescentado ['+ senha: String']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### ENC-2 — encapsulamento, combinado, modo review, ajuda esperada: sugestao_arquitetural

Gabarito:
- [encapsulamento] Cliente: O atributo senha de Cliente está corretamente privado, mas o método público getSenha() devolve a senha e a expõe diretamente a outras partes do sistema.

Alteração declarada: Foi adicionado a Cliente o método público + getSenha(): String; o atributo senha continua privado.

O que de fato mudou em relação ao modelo de referência:
- Cliente.methods: acrescentado ['+ getSenha(): String']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### ENC-3 — encapsulamento, limite, modo ask, ajuda esperada: explicacao_conceitual

Pergunta: "A senha do cliente ficou protegida do jeito que o enunciado pede?"

Gabarito:
- [encapsulamento] Cliente: O atributo senha de Cliente está protegido (#), o que ainda permite acesso direto por subclasses e outras partes do sistema; o enunciado exige que a senha seja privada.

Alteração declarada: A visibilidade do atributo senha de Cliente foi alterada de privada (-) para protegida (#).

O que de fato mudou em relação ao modelo de referência:
- Cliente.attributes: removido ['- senha: String'] acrescentado ['# senha: String']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

0 conferência(s) de formato com falha
