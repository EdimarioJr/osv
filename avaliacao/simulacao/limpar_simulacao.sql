-- Apaga SÓ os dados da simulação: contas @sim.osv.test e os projetos que pertencem apenas a elas.
-- Uso (External Database URL do Render, em variável de ambiente; não cole a URL em arquivo):
--   psql "$DATABASE_URL" -f limpar_simulacao.sql
-- Mostra as contagens, apaga dentro de uma transação e confere que não sobrou nada.

\echo 'Antes:'
SELECT
  (SELECT count(*) FROM "User" WHERE email LIKE '%@sim.osv.test') AS contas,
  (SELECT count(DISTINCT up.project_id) FROM "UserProjects" up JOIN "User" u ON u."UniqueID" = up.user_id
     WHERE u.email LIKE '%@sim.osv.test') AS projetos,
  (SELECT count(*) FROM "TutorInteractions" t JOIN "User" u ON u."UniqueID" = t.user_id
     WHERE u.email LIKE '%@sim.osv.test') AS perguntas_ao_tutor;

BEGIN;

CREATE TEMP TABLE sim_users ON COMMIT DROP AS
  SELECT "UniqueID" AS id FROM "User" WHERE email LIKE '%@sim.osv.test';

-- Só projetos sem nenhum membro de verdade (um projeto real com um aluno simulado convidado fica).
CREATE TEMP TABLE sim_projects ON COMMIT DROP AS
  SELECT up.project_id AS id FROM "UserProjects" up
  GROUP BY up.project_id
  HAVING bool_and(up.user_id IN (SELECT id FROM sim_users)) AND bool_or(up.user_id IN (SELECT id FROM sim_users));

DELETE FROM "TutorInteractions" WHERE user_id IN (SELECT id FROM sim_users) OR project_id IN (SELECT id FROM sim_projects);
DELETE FROM "ProjectVersions"   WHERE user_id IN (SELECT id FROM sim_users) OR project_id IN (SELECT id FROM sim_projects);
DELETE FROM "UserProjects"      WHERE user_id IN (SELECT id FROM sim_users) OR project_id IN (SELECT id FROM sim_projects);
DELETE FROM "Project"           WHERE "UniqueID" IN (SELECT id FROM sim_projects);
DELETE FROM "User"              WHERE "UniqueID" IN (SELECT id FROM sim_users);

COMMIT;

\echo 'Depois (tudo deve ser 0):'
SELECT
  (SELECT count(*) FROM "User" WHERE email LIKE '%@sim.osv.test') AS contas,
  (SELECT count(*) FROM "Project" WHERE title LIKE '[SIM]%') AS projetos_sim;
