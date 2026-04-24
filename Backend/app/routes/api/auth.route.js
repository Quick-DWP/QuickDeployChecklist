import { Op } from 'sequelize'
import { fn, col, where } from 'sequelize'
import { createRemoteJWKSet, jwtVerify } from 'jose'

const azureJwksCache = new Map()
const HARDCODED_ADMIN_EMAILS = new Set([
  'ratnarit@quick-transformation.com',
  'kavee@quick-transformation.com',
])

function getAzureAuthConfig(fastify) {
  const azure = fastify.config?.auth?.azure_ad || {}
  const providerEnabled = fastify.config?.auth?.providers?.azure_ad === true

  return {
    enabled: providerEnabled,
    tenantId: String(azure.tenant_id || '').trim(),
    clientId: String(azure.client_id || '').trim(),
    clientSecret: String(process.env.AZURE_AD_CLIENT_SECRET || azure.client_secret || '').trim(),
    audience: String(azure.audience || '').trim(),
  }
}

function getAzureJwks(tenantId) {
  if (!azureJwksCache.has(tenantId)) {
    const jwks = createRemoteJWKSet(new URL(`https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`))
    azureJwksCache.set(tenantId, jwks)
  }

  return azureJwksCache.get(tenantId)
}

async function verifyAzureIdToken(idToken, azureConfig) {
  const acceptedAudiences = [azureConfig.clientId, azureConfig.audience].filter(Boolean)
  const { payload } = await jwtVerify(idToken, getAzureJwks(azureConfig.tenantId), {
    issuer: `https://login.microsoftonline.com/${azureConfig.tenantId}/v2.0`,
    audience: acceptedAudiences,
  })

  return payload
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

function resolveEffectiveRole(user) {
  const email = normalizeEmail(user?.email)
  if (HARDCODED_ADMIN_EMAILS.has(email)) {
    return 'Admin'
  }
  return user.role
}

function shapeUser(user) {
  const role = resolveEffectiveRole(user)
  return {
    id: user.id,
    name: user.name,
    search_name: user.search_name,
    email: user.email,
    role,
  }
}

export default async function authRoutes(fastify) {
  fastify.get('/providers', async () => {
    const azureConfig = getAzureAuthConfig(fastify)
    return {
      ok: true,
      data: [
        { id: 'mock-user-db', type: 'mock', enabled: true },
        { id: 'azure-ad', type: 'oauth2-oidc', enabled: azureConfig.enabled && Boolean(azureConfig.tenantId && azureConfig.clientId) },
      ],
    }
  })

  fastify.get('/mock-users', async (request, reply) => {
    if (!fastify.db?.Users) {
      return reply.code(500).send({ ok: false, message: 'Users model is unavailable' })
    }

    const query = request.query || {}
    const q = typeof query.q === 'string' ? query.q.trim() : ''
    const limit = Math.min(Math.max(Number(query.limit) || 100, 1), 300)

    const where = {}
    if (q) {
      where[Op.or] = [
        { id: { [Op.iLike]: `%${q}%` } },
        { name: { [Op.iLike]: `%${q}%` } },
        { search_name: { [Op.iLike]: `%${q}%` } },
      ]
    }

    try {
      const rows = await fastify.db.Users.findAll({
        where,
        attributes: ['id', 'name', 'search_name', 'email', 'role'],
        order: [['id', 'ASC']],
        limit,
      })
      return reply.send({ ok: true, data: rows.map(shapeUser) })
    } catch (error) {
      return reply.code(400).send({ ok: false, message: error.message })
    }
  })

  fastify.post('/mock-login', async (request, reply) => {
    if (!fastify.db?.Users) {
      return reply.code(500).send({ ok: false, message: 'Users model is unavailable' })
    }

    const body = request.body || {}
    const userId = typeof body.userId === 'string' ? body.userId.trim() : ''
    if (!userId) {
      return reply.code(400).send({ ok: false, message: 'userId is required' })
    }

    const user = await fastify.db.Users.findByPk(userId)
    if (!user) {
      return reply.code(401).send({ ok: false, message: 'Invalid login user' })
    }

    const shapedUser = shapeUser(user)
    const token = await reply.jwtSign({
      sub: shapedUser.id,
      role: shapedUser.role,
      name: shapedUser.name,
      provider: 'mock-user-db',
    })

    return reply.send({
      ok: true,
      data: {
        provider: 'mock-user-db',
        tokenType: 'Bearer',
        accessToken: token,
        user: shapedUser,
      },
    })
  })

  fastify.post('/azure-login', async (request, reply) => {
    if (!fastify.db?.Users) {
      return reply.code(500).send({ ok: false, message: 'Users model is unavailable' })
    }

    const azureConfig = getAzureAuthConfig(fastify)
    if (!azureConfig.enabled) {
      return reply.code(400).send({ ok: false, message: 'Azure AD provider is disabled' })
    }

    if (!azureConfig.tenantId || !azureConfig.clientId) {
      return reply.code(500).send({ ok: false, message: 'Azure AD is not configured correctly' })
    }

    const body = request.body || {}
    const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : ''
    if (!idToken) {
      return reply.code(400).send({ ok: false, message: 'idToken is required' })
    }

    let payload
    try {
      payload = await verifyAzureIdToken(idToken, azureConfig)
    } catch {
      return reply.code(401).send({ ok: false, message: 'Invalid Azure AD token' })
    }

    const payloadEmail = normalizeEmail(payload.email || payload.preferred_username || payload.upn)
    if (!payloadEmail) {
      return reply.code(401).send({ ok: false, message: 'Azure AD token missing email claim' })
    }

    const user = await fastify.db.Users.findOne({
      where: where(fn('lower', col('email')), payloadEmail),
    })

    if (!user) {
      return reply.code(403).send({ ok: false, message: 'This Microsoft account is not authorized in this system' })
    }

    const shapedUser = shapeUser(user)
    const token = await reply.jwtSign({
      sub: shapedUser.id,
      role: shapedUser.role,
      name: shapedUser.name,
      provider: 'azure-ad',
      email: shapedUser.email,
    })

    return reply.send({
      ok: true,
      data: {
        provider: 'azure-ad',
        tokenType: 'Bearer',
        accessToken: token,
        user: shapedUser,
      },
    })
  })

  fastify.get('/me', { preHandler: fastify.authenticate }, async (request, reply) => {
    if (!fastify.db?.Users) {
      return reply.code(500).send({ ok: false, message: 'Users model is unavailable' })
    }

    const userId = request.user?.sub
    const user = await fastify.db.Users.findByPk(userId)
    if (!user) {
      return reply.code(404).send({ ok: false, message: 'User not found' })
    }

    return reply.send({ ok: true, data: shapeUser(user) })
  })
}
