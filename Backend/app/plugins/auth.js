import fp from 'fastify-plugin'
import fastifyJwt from '@fastify/jwt'

export default fp(async function authPlugin(fastify) {
  const configAuth = fastify.config?.auth || {}

  const jwtSecret = process.env.AUTH_JWT_SECRET || configAuth.jwt_secret || (process.env.NODE_ENV === 'production' ? '' : 'dev-insecure-jwt-secret-change-me')

  if (!jwtSecret) {
    throw new Error('Missing JWT secret. Set AUTH_JWT_SECRET or config.auth.jwt_secret')
  }

  await fastify.register(fastifyJwt, {
    secret: jwtSecret,
    sign: {
      expiresIn: configAuth.access_token_ttl || '8h',
      issuer: 'appdeploychecklist',
      audience: 'appdeploychecklist-client',
    },
    verify: {
      issuer: 'appdeploychecklist',
      audience: 'appdeploychecklist-client',
    },
  })

  fastify.decorate('authenticate', async function authenticate(request, reply) {
    try {
      await request.jwtVerify()
    } catch {
      return reply.code(401).send({ ok: false, message: 'Unauthorized' })
    }
  })
})
