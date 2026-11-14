import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { authRoutes } from './modules/auth/routes';
import corsPlugin from './plugins/cors';
import { projectRoutes } from './modules/project/routes';
import { tutorRoutes } from './modules/tutor/routes';
import { userRoutes } from './modules/user/routes';
import { passwordRecoveryRoutes } from './modules/auth/password-recovery.routes';
import { completeSignupRoutes } from './modules/auth/complete-signup.routes';

// Sem JWT_SECRET (ou com o valor de exemplo, em produção) qualquer um poderia forjar tokens: não sobe.
const jwtSecret = process.env.JWT_SECRET;
const placeholderSecrets = ['change_me_in_production', 'troque_em_producao', 'dev_secret'];
if (!jwtSecret || (process.env.NODE_ENV === 'production' && placeholderSecrets.includes(jwtSecret))) {
  console.error('JWT_SECRET ausente ou com valor de exemplo. Defina um segredo longo e aleatório.');
  process.exit(1);
}

const server = Fastify();
server.register(corsPlugin);

server.register(fastifyJwt, {
  secret: jwtSecret,
});

server.addHook('onRequest', async (request, reply) => {
  const publicRoutes = [
    '/health',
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

// Verificação de saúde para o serviço de hospedagem (pública, não toca no banco).
server.get('/health', async () => ({ status: 'ok' }));


authRoutes(server);
projectRoutes(server);
tutorRoutes(server);
userRoutes(server);
passwordRecoveryRoutes(server);
completeSignupRoutes(server);

const start = async () => {
  try {
    // Hospedagens (Render, Railway...) informam a porta em PORT; local/Docker usa 3000.
    const port = Number(process.env.PORT) || 3000;
    await server.listen({ port, host: '0.0.0.0' });
    console.log(`Servidor rodando na porta ${port}`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();
