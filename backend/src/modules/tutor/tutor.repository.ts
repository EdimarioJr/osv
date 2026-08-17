import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export class TutorRepository {
  async logInteraction(data: {
    projectId: string;
    userId: string;
    mode: 'ASK' | 'REVIEW';
    question?: string | null;
    response: unknown;
    structureSnapshot: unknown;
  }) {
    return prisma.tutorInteraction.create({
      data: {
        project_id: data.projectId,
        user_id: data.userId,
        mode: data.mode,
        question: data.question ?? null,
        response: data.response as any,
        structureSnapshot: data.structureSnapshot as any,
      },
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
