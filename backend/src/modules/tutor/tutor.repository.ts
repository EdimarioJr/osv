import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export class TutorRepository {
  async logInteraction(data: {
    projectId: string;
    userId: string;
    mode: 'ASK' | 'REVIEW';
    question?: string | null;
    questionCategory?: string | null;
    response: unknown;
    affectedClassIds?: string[] | null;
    structureSnapshot: unknown;
    requestedHelpType?: string | null;
    feedbackType?: string | null;
    topic?: string | null;
    structureSource?: string | null;
    unsavedChanges?: boolean | null;
    projectVersionId?: string | null;
  }) {
    return prisma.tutorInteraction.create({
      data: {
        project_id: data.projectId,
        user_id: data.userId,
        mode: data.mode,
        question: data.question ?? null,
        questionCategory: (data.questionCategory as any) ?? null,
        response: data.response as any,
        affectedClassIds: data.affectedClassIds ? data.affectedClassIds : null,
        structureSnapshot: data.structureSnapshot as any,
        requestedHelpType: data.requestedHelpType ?? null,
        feedbackType: data.feedbackType ?? null,
        topic: data.topic ?? null,
        structureSource: data.structureSource ?? null,
        unsavedChanges: data.unsavedChanges ?? null,
        projectVersionId: data.projectVersionId ?? null,
      },
    });
  }

  /** Falha do tutor (chamada ou resposta fora do formato após duas tentativas): indicador da Etapa 4. */
  async logFailure(data: { projectId: string; userId: string; mode: 'ASK' | 'REVIEW'; reason: string }) {
    return prisma.tutorFailure.create({
      data: { project_id: data.projectId, user_id: data.userId, mode: data.mode, reason: data.reason },
    });
  }

  async listByProject(projectId: string) {
    return prisma.tutorInteraction.findMany({
      where: { project_id: projectId },
      orderBy: { createdAt: 'asc' },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });
  }
}
