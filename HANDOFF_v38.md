# Handoff — TCC v38 (código aplicado em 12/11/2026)

Continuação do `HANDOFF.md` da v37. Este documento registra o que foi feito no **código** do OSV + tutor nesta sessão, para atualizar o **texto do TCC** (`tcc_completo.tex`). As decisões da v37 (seções 2 e 3 do handoff anterior) continuam valendo; nada aqui as altera.

**Estado:** alterações aplicadas no working tree, **sem commit**. Schema Prisma válido (`prisma validate`) e backend compila sem erros (`tsc --noEmit`). **Migrações ainda não executadas** em um banco (Docker estava parado); serão aplicadas no próximo `docker compose up` (`prisma migrate deploy`). O backend não tem suíte de testes.

---

## 1. O que foi feito no código (itens 1–4 da seção 4 da v37)

| # | Item da v37 | Situação | Arquivo(s) |
|---|---|---|---|
| 1 | Três trechos do prompt (Quadro 2) | **Feito** | `backend/src/modules/tutor/knowledge-base.ts` |
| 2 | `duvida_instanciacao` no enum `QuestionCategory` + migração | **Feito** | `schema.prisma`, migração `20261112000000_add_duvida_instanciacao`, tipos backend/frontend, formato de resposta do modo `ask` |
| 3 | RF-T09 (versão do projeto a cada salvamento) | **Feito** | `schema.prisma`, migração `20261112000100_add_project_versions`, módulo `project` |
| 4 | `maxOutputTokens = 2048` no Gemini | **Feito** | `backend/src/modules/tutor/llm-provider.ts` |

### 1.1 Prompt (`knowledge-base.ts`) — o Quadro 2 agora pode reproduzir literalmente
- "Toda resposta deve se enquadrar em **exatamente um** destes quatro tipos."
- Exemplo corretivo: "o atributo 'senha' da classe Usuario está público, o que expõe o estado interno do objeto".
- "…o que é normal em classes abstratas." (sem "/base").
- **Não aplicado:** a regra proposta das crases (citar elementos existentes entre crases; sugestões novas sem crases). Continua em discussão.

### 1.2 Enum `QuestionCategory` (banco e tipos)
Valores atuais, na ordem:
`duvida_instanciacao`, `duvida_heranca`, `duvida_polimorfismo`, `duvida_encapsulamento`, `duvida_abstracao`, `duvida_associacao`, `duvida_agregacao`, `validacao_estrutura`, `outro`.

A Fig. 22 e a Seção 4.7 já citavam `duvida_instanciacao`; agora o código bate com elas. Ver ponto de atenção 3.1 sobre os valores extras.

### 1.3 RF-T09 — versões do projeto
**Nova tabela** `ProjectVersions` (modelo Prisma `ProjectVersion`). As colunas das tabelas existentes do OSV (`User`, `Project`, `UserProjects`, `TutorInteractions`) **não foram alteradas**; só ganharam campos de relação no Prisma, que não viram colunas.

| Campo | Tipo | Observação |
|---|---|---|
| `id` (coluna `UniqueID`) | UUID (texto) | chave primária |
| `project_id` | texto, FK → `Project` | `ON DELETE CASCADE` |
| `user_id` | texto, FK → `User` | quem salvou |
| `structure` | JSONB | estrutura completa no momento do salvamento |
| `createdAt` | timestamp | data e hora do salvamento (padrão `now()`) |

Índice em (`project_id`, `createdAt`).

**Comportamento:**
- **Criação do projeto** → grava a versão 1 com a estrutura inicial.
- **Cada salvamento** (`PUT /projects/:id`, botão "Salvar" do editor, que sempre envia a estrutura) → atualiza o projeto **e** grava uma nova versão **na mesma transação** (ou grava os dois, ou nenhum).
- Grava versão mesmo que a estrutura não tenha mudado (cada clique em "Salvar" = um registro com data e hora).
- **Nova rota:** `GET /projects/:id/versions` → lista as versões em ordem cronológica (só para membros do projeto). É a fonte para a análise da Etapa 4.
- Excluir o projeto exclui as versões (cascata). Sem isso, qualquer projeto salvo uma vez não poderia mais ser excluído.

**Para o texto:** RF-T09 pode passar de pendente para implementado. A figura do diagrama de classes (modelo de dados) precisa da nova entidade `ProjectVersion` (ou `ProjectVersions`), ligada a `Project` (1 → N) e a `User` (1 → N).

Isso também responde à dúvida da nota v34, item 4: no schema real as FKs são mesmo `project_id`/`user_id` (snake_case) e o carimbo de tempo é `createdAt`, tanto em `TutorInteractions` quanto em `ProjectVersions`.

### 1.4 Gemini — limite de saída
`GeminiProvider` agora usa `generationConfig: { maxOutputTokens: 2048 }`, igual ao `max_tokens: 2048` do provedor Anthropic. **Fecha a pendência da tabela de parâmetros** ("limite de tokens no Gemini").

---

## 2. Fatos do código que o texto deve refletir (descobertos nesta sessão)

1. **O tutor analisa o último estado SALVO, não o que está na tela.** Os modos `ask` e `review` leem `Project.structure` do banco; o frontend não envia a estrutura junto com a pergunta. Consequências para o texto:
   - "Estado da estrutura no momento da resposta" (unidade de análise, v37 decisão 4) = **última versão salva antes da interação**.
   - O `structureSnapshot` gravado em `TutorInteractions` é igual à última `ProjectVersion` anterior ao `createdAt` da interação. Dá para ligar interação ↔ versão pelo carimbo de tempo.
   - O roteiro da sessão (Apêndice G) e a apresentação do tutor (5 min) devem instruir: **salvar antes de perguntar ao tutor**. Já existia a instrução de salvar ao concluir cada parte do enunciado; reforçar.
   - "Corrigido/não corrigido" = comparar a versão da interação com a **versão salva seguinte** (ou a última, para o modelo final).
2. **Provedor padrão é Claude, não Gemini.** Se `ANTHROPIC_API_KEY` estiver definida, ela tem prioridade, e o `docker-compose.dev.yml` define `LLM_PROVIDER=anthropic` por padrão. Para o estudo com Gemini é preciso `LLM_PROVIDER=gemini` no `.env`. Registrar no texto (Seção 4.3.1 / parâmetros) que a escolha do provedor é por variável de ambiente.
3. **IDs de modelo padrão no código:** Gemini = `gemini-3.6-flash` (sobrescrevível por `GEMINI_MODEL`); Anthropic = `claude-sonnet-4-5-20250929` (`ANTHROPIC_MODEL`). Conferir se a tabela de parâmetros cita o mesmo ID que será usado nas Etapas 3 e 4.
4. **Categorias por modo:** o modo `review` usa `category` ∈ {`instanciacao`, `heranca`, `polimorfismo`, `encapsulamento`, `outro`} (guardado só dentro do JSON `response`); o modo `ask` usa `questionCategory` (o enum da seção 1.2, guardado em coluna). `affectedClassIds` é gravado em coluna nos dois modos (no `review`, a união dos IDs de todos os achados).

---

## 3. Pontos de atenção (não resolvidos — decidir)

1. **Enum × categorias do TCC.** O TCC trabalha com quatro categorias (instanciação, herança, polimorfismo, encapsulamento). O enum também tem `duvida_abstracao`, `duvida_associacao` e `duvida_agregacao`. Opções: (a) o texto passa a listar todas as categorias de dúvida do enum; ou (b) remover os três valores do enum e do prompt. Decidir antes de atualizar a Fig. 22 / Seção 4.7.
2. **Risco de perda de log.** Se o modelo devolver uma `questionCategory` fora do enum, a gravação da interação falha e o log é perdido (o estudante recebe a resposta normalmente). Na Etapa 4 isso apagaria dados. Correção simples proposta: mapear valores desconhecidos para `outro` antes de gravar. **Não aplicado.** Se não corrigir, declarar como ameaça.
3. **Exclusão de projeto.** Excluir um projeto apaga suas versões (cascata), enquanto `TutorInteractions` impede a exclusão (`RESTRICT`). Para a pesquisa: exportar versões e logs antes de qualquer exclusão; pode valer uma linha no TCLE/protocolo sobre retenção dos dados.

---

## 4. Pendências que continuam (da v37)

**Código (seção 4 da v37):**
- 5. Verificador: testar o adaptador com exportação real do OSV; congelar versão e registrar SHA-256.
- 6. Classificador: adaptar `from verificador import verificar`; acrescentar a medida de correção usando agora `GET /projects/:id/versions` (versão da interação × versão seguinte); atualizar a assinatura de `avaliar_logs.py` (Apêndice C ainda diz que a correção está "fora do escopo").
- 7. (se aprovado) script do juiz LLM e script de concordância (2×2, kappa).
- Rodar as migrações (`docker compose up`) e conferir que a tabela `ProjectVersions` recebe uma linha por salvamento.
- Commitar (as alterações estão misturadas com mudanças anteriores não commitadas do tutor: enum, `affectedClassIds`, painel).

**Texto (`\pend{}`):**
- ~~Requisitos: concluir RF-T09~~ → **implementado**; trocar a pendência por descrição (seção 1.3).
- ~~Parâmetros: limite de tokens no Gemini~~ → **2048**, igual ao Anthropic.
- Atualizar a figura do diagrama de classes com `ProjectVersion`.
- Seção 4.7 / Fig. 22: alinhar com a decisão do ponto 3.1.
- Etapa 4 / Apêndice G: "salvar antes de perguntar ao tutor" (fato 2.1).
- Demais pendências da v37 inalteradas: visibilidade de atributos, verificador (hash/URL/adaptador), 20 casos (Apêndice D), limiares de liberação, matriculados, tradução da SUS, CEP (data e CAAE), URL do repositório, Seção 5, referências incompletas, páginas de Booch/Farinelli/Gutiérrez, epígrafe de Camus.

---

## 5. Prompt sugerido para atualizar o TCC
> Leia o HANDOFF.md (v37) e este HANDOFF_v38.md. No `tcc_completo.tex`: (1) confira se o Quadro 2 reproduz exatamente os três trechos da seção 1.1; (2) troque as pendências de RF-T09 e do limite de tokens do Gemini pelo que está nas seções 1.3 e 1.4; (3) acrescente a entidade `ProjectVersion` à descrição do modelo de dados (e me diga o que mudar na figura); (4) na Etapa 4, defina "estado no momento da resposta" como a última versão salva e acrescente ao roteiro (Apêndice G) a instrução de salvar antes de perguntar ao tutor; (5) registre que o provedor é escolhido por variável de ambiente e confira o ID do modelo na tabela de parâmetros; (6) não altere a Seção 4.7/Fig. 22 até eu decidir o ponto 3.1. Marque com `\pend{}` o que depender de decisão minha.
