import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { authRoutes } from './modules/auth/routes';
import corsPlugin from './plugins/cors';
import { projectRoutes } from './modules/project/routes';
import { tutorRoutes } from './modules/tutor/routes';
import { userRoutes } from './modules/user/routes';
import { passwordRecoveryRoutes } from './modules/auth/password-recovery.routes';
import { completeSignupRoutes } from './modules/auth/complete-signup.routes';

const server = Fastify();
server.register(corsPlugin);

server.register(fastifyJwt, {
  secret: process.env.JWT_SECRET || '',
});

server.addHook('onRequest', async (request, reply) => {
  const publicRoutes = [
    '/login',
    '/register',
    '/password-recovery',
    '/reset-password',
    '/complete-signup',
  ];
  if (publicRoutes.some(route => request.url.startsWith(route))) {
    return;
  }
  try {
    await request.jwtVerify();
  } catch (err) {
    return reply.code(401).send({ error: 'Token inválido ou ausente' });
  }
});

server.get('/', async (request, reply) => {
  return { status: 'API Fastify rodando!' };
});


authRoutes(server);
projectRoutes(server);
tutorRoutes(server);
userRoutes(server);
passwordRecoveryRoutes(server);
completeSignupRoutes(server);

const start = async () => {
  try {
    await server.listen({ port: 3000, host: '0.0.0.0' });
    console.log('Servidor rodando em http://localhost:3000');
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();
