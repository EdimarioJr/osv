-- CreateEnum
CREATE TYPE "QuestionCategory" AS ENUM (
    'duvida_heranca',
    'duvida_polimorfismo',
    'duvida_encapsulamento',
    'duvida_abstracao',
    'duvida_associacao',
    'duvida_agregacao',
    'validacao_estrutura',
    'outro'
);

-- AlterTable
ALTER TABLE "TutorInteractions" ADD COLUMN "questionCategory" "QuestionCategory",
ADD COLUMN "affectedClassIds" JSONB;
