import type { FastifyRequest, FastifyReply } from 'fastify';
import { TutorService } from './tutor.service';
import { ProjectRepository } from '../project/project.repository';
import { ProjectService } from '../project/project.service';
import type { AskRequestDTO } from './tutor.types';
import { MAX_QUESTION_CHARS, MAX_STRUCTURE_CHARS } from './tutor.prompts';

const projectRepository = new ProjectRepository();
const projectService = new ProjectService(projectRepository);
const tutorService = new TutorService(projectRepository);

export class TutorController {
  async ask(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as any;
    const { question, structure } = request.body as AskRequestDTO;
    // @ts-ignore
    const userId = request.user.sub;

    if (!question || !question.trim()) {
      return reply.code(400).send({ error: 'Informe uma pergunta.' });
    }
    // Guardrails de entrada: tamanho da pergunta e da estrutura enviada pela tela.
    if (question.length > MAX_QUESTION_CHARS) {
      return reply.code(400).send({ error: `Pergunta muito longa (máximo de ${MAX_QUESTION_CHARS} caracteres).` });
    }
    if (structure !== undefined && JSON.stringify(structure).length > MAX_STRUCTURE_CHARS) {
      return reply.code(400).send({ error: 'O modelo enviado é grande demais para o tutor.' });
    }

    const role = await projectService.getUserRole(id, userId);
    if (!role) {
      return reply.code(403).send({ error: 'Acesso negado: você não faz parte deste projeto.' });
    }

    try {
      const result = await tutorService.ask(id, userId, question, structure);
      return reply.send(result);
    } catch (error: any) {
      request.log.error(error);
      return reply.code(502).send({ error: 'Falha ao consultar o tutor inteligente.', details: error?.message });
    }
  }

  async review(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as any;
    // @ts-ignore
    const userId = request.user.sub;

    const role = await projectService.getUserRole(id, userId);
    if (!role) {
      return reply.code(403).send({ error: 'Acesso negado: você não faz parte deste projeto.' });
    }

    try {
      const result = await tutorService.review(id, userId);
      return reply.send(result);
    } catch (error: any) {
      request.log.error(error);
      return reply.code(502).send({ error: 'Falha ao gerar a revisão do tutor inteligente.', details: error?.message });
    }
  }

  async logs(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as any;
    // @ts-ignore
    const userId = request.user.sub;

    const role = await projectService.getUserRole(id, userId);
    if (!role) {
      return reply.code(403).send({ error: 'Acesso negado: você não faz parte deste projeto.' });
    }

    const logs = await tutorService.listLogs(id);
    return reply.send(logs);
  }
}
