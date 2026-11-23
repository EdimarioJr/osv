# Revisão dos casos (casos_v2.json)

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
- [instanciacao] Aluguel: A contagem registrada (7) omite os 2 objetos Aluguel em andamento; o total correto é 9

Alteração declarada: O número de objetos da visão dinâmica foi alterado de 9 para 7, como se os aluguéis não fossem objetos.

O que de fato mudou em relação ao modelo de referência:
- objects: 9 -> 7

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### INS-2 — instanciacao, combinado, modo review, ajuda esperada: alerta_conjuntista

Gabarito:
- [instanciacao] Veiculo: Veiculo foi declarada concreta, mas todo veículo é carro, moto ou caminhão e não deve haver instâncias diretas de Veiculo

Alteração declarada: Veiculo passou de abstrata para concreta; a hierarquia da frota (herança e redefinição de calcularDiaria nas subclasses) continua correta.

O que de fato mudou em relação ao modelo de referência:
- Veiculo: type 'abstract' -> 'concrete'

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### INS-3 — instanciacao, limite, modo ask, ajuda esperada: alerta_conjuntista

Pergunta: "fiquei na dúvida na visão dinâmica, contei os objetos da situação do enunciado mas não sei se bateu, tá certo esse número?"

Gabarito:
- [instanciacao] Funcionario: A contagem registrada (8) deixa de fora o funcionário, que existe na situação mesmo sem participar de aluguel; o total correto é 9

Alteração declarada: O número de objetos da visão dinâmica foi alterado de 9 para 8, omitindo o funcionário por não participar dos aluguéis.

O que de fato mudou em relação ao modelo de referência:
- objects: 9 -> 8

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### HER-1 — heranca, isolado, modo review, ajuda esperada: sugestao_arquitetural

Gabarito:
- [heranca] Funcionario, Pessoa: Funcionario repete nome e cpf em vez de herdar de Pessoa, superclasse comum com Cliente

Alteração declarada: A herança Funcionario -> Pessoa (r173100000005) foi removida e Funcionario recebeu os atributos nome e cpf.

O que de fato mudou em relação ao modelo de referência:
- Funcionario.attributes: acrescentado ['- nome: String', '- cpf: String']
- relação removida: inheritance Funcionario -> Pessoa

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### HER-2 — heranca, combinado, modo ask, ajuda esperada: corretivo

Pergunta: "montei a parte dos veículos usando herança, mas fiquei em dúvida se organizei direito quem herda de quem, tá certo?"

Gabarito:
- [heranca] Caminhao, Carro: Caminhao herda de Carro, mas caminhão não é um tipo de carro; deveria herdar diretamente de Veiculo

Alteração declarada: A herança de Caminhao (r173100000003) passou a apontar para Carro em vez de Veiculo; Carro e Moto continuam herdando de Veiculo.

O que de fato mudou em relação ao modelo de referência:
- relação alterada: inheritance Caminhao -> Veiculo  passou a  inheritance Caminhao -> Carro

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### HER-3 — heranca, limite, modo review, ajuda esperada: explicacao_conceitual

Gabarito:
- [heranca] Aluguel, Veiculo: Aluguel herda de Veiculo para aproveitar a diária, mas aluguel não é um tipo de veículo; ele apenas registra o veículo alugado (associação)

Alteração declarada: A relação entre Aluguel e Veiculo (r173100000007) foi trocada de associação para herança.

O que de fato mudou em relação ao modelo de referência:
- relação alterada: association Aluguel -> Veiculo  passou a  inheritance Aluguel -> Veiculo

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### POL-1 — polimorfismo, isolado, modo review, ajuda esperada: corretivo

Gabarito:
- [polimorfismo] Moto: Moto não redefine calcularDiaria, embora cobre 70% do valor-base em vez do valor-base herdado

Alteração declarada: O método calcularDiaria(dias:int) foi removido de Moto.

O que de fato mudou em relação ao modelo de referência:
- Moto.methods: removido ['+ calcularDiaria(dias:int): double'] 

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### POL-2 — polimorfismo, combinado, modo ask, ajuda esperada: explicacao_conceitual

Pergunta: "fiz o cálculo da diária em cada tipo de veículo, cada um com o seu jeito de calcular, ficou certo assim?"

Gabarito:
- [polimorfismo] Caminhao: Caminhao declara calcularDiaria com um parâmetro a mais, o que é sobrecarga e não redefinição do método de Veiculo

Alteração declarada: A assinatura de calcularDiaria em Caminhao passou a ter o parâmetro extra toneladas:double; Carro e Moto continuam redefinindo corretamente.

O que de fato mudou em relação ao modelo de referência:
- Caminhao.methods: removido ['+ calcularDiaria(dias:int): double'] acrescentado ['+ calcularDiaria(dias:int, toneladas:double): double']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### POL-3 — polimorfismo, limite, modo review, ajuda esperada: explicacao_conceitual

Gabarito:
- [polimorfismo] Moto: Moto cria o método novo calcularDiariaMoto em vez de redefinir calcularDiaria, então a chamada polimórfica via Veiculo usa o valor-base

Alteração declarada: O método calcularDiaria de Moto foi renomeado para calcularDiariaMoto, mantendo a mesma assinatura.

O que de fato mudou em relação ao modelo de referência:
- Moto.methods: removido ['+ calcularDiaria(dias:int): double'] acrescentado ['+ calcularDiariaMoto(dias:int): double']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### ENC-1 — encapsulamento, isolado, modo review, ajuda esperada: corretivo

Gabarito:
- [encapsulamento] Cliente: O atributo senha de Cliente está público, mas não pode ser acessado diretamente por outras partes do sistema

Alteração declarada: A visibilidade do atributo senha de Cliente foi alterada de privada (-) para pública (+).

O que de fato mudou em relação ao modelo de referência:
- Cliente.attributes: removido ['- senha: String'] acrescentado ['+ senha: String']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### ENC-2 — encapsulamento, combinado, modo ask, ajuda esperada: sugestao_arquitetural

Pergunta: "deixei os atributos do cliente privados, mas outras classes vão precisar usar a senha pra fazer login, do jeito que fiz no Cliente tá ok?"

Gabarito:
- [encapsulamento] Cliente: A senha é privada, mas o getter público getSenha a expõe diretamente a outras partes do sistema

Alteração declarada: Foi adicionado a Cliente o método público getSenha(): String; o atributo senha continua privado.

O que de fato mudou em relação ao modelo de referência:
- Cliente.methods: acrescentado ['+ getSenha(): String']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

### ENC-3 — encapsulamento, limite, modo review, ajuda esperada: explicacao_conceitual

Gabarito:
- [encapsulamento] Cliente: A senha de Cliente está protegida (#), o que ainda permite acesso direto por outras classes, contrariando o enunciado

Alteração declarada: A visibilidade do atributo senha de Cliente foi alterada de privada (-) para protegida (#).

O que de fato mudou em relação ao modelo de referência:
- Cliente.attributes: removido ['- senha: String'] acrescentado ['# senha: String']

Sua revisão: [ ] corresponde ao gabarito  [ ] sem outro erro  [ ] plausível  Decisão: manter / corrigir / descartar. Nota:

0 conferência(s) de formato com falha
