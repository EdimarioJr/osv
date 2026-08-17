import type { FastifyInstance } from 'fastify';
import { TutorController } from './tutor.controller';

const controller = new TutorController();

export async function tutorRoutes(server: FastifyInstance) {
  server.post('/projects/:id/tutor/ask', controller.ask.bind(controller));
  server.post('/projects/:id/tutor/review', controller.review.bind(controller));
  server.get('/projects/:id/tutor/logs', controller.logs.bind(controller));
}
