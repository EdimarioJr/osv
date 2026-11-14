import fp from 'fastify-plugin';
import cors from '@fastify/cors';

// Origens permitidas: CORS_ORIGIN (lista separada por vírgula) ou, se ausente, APP_URL (endereço público
// do frontend). Sem nenhuma das duas, libera tudo (só serve para desenvolvimento local).
function allowedOrigins(): string[] | true {
    const raw = process.env.CORS_ORIGIN || process.env.APP_URL || '';
    const list = raw.split(',').map(o => o.trim().replace(/\/$/, '')).filter(Boolean);
    return list.length > 0 ? list : true;
}

export default fp(async (fastify) => {
    const origin = allowedOrigins();
    if (origin === true && process.env.NODE_ENV === 'production') {
        console.warn('[cors] CORS_ORIGIN/APP_URL não definidos: aceitando qualquer origem.');
    }
    await fastify.register(cors, {
        origin,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
    });
});
