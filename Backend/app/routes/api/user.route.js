import { Op } from 'sequelize'

function normalizeRole(value) {
  return String(value || '').trim().toLowerCase()
}

function hasRole(userRole, allowedRoles) {
  const normalized = normalizeRole(userRole)
  if (normalized === 'admin') {
    return true
  }
  return allowedRoles.some((role) => normalizeRole(role) === normalized)
}

const WORKFLOW_ROLES = ['Dev', 'SA', 'Tech Lead', 'PM']

export default async function userRoutes(fastify) {
  fastify.get('/', async (request, reply) => {
    if (!hasRole(request.user?.role, WORKFLOW_ROLES)) {
      return reply.code(403).send({ ok: false, message: 'Forbidden: users listing is not allowed for this role' })
    }

    if (!fastify.db?.Users) {
      return reply.code(500).send({ ok: false, message: 'Users model is unavailable' })
    }

    const query = request.query || {}
    const q = typeof query.q === 'string' ? query.q.trim() : ''
    const limit = Math.min(Math.max(Number(query.limit) || 100, 1), 300)
    const roleFilterValues = typeof query.roles === 'string'
      ? query.roles.split(',').map((item) => item.trim()).filter(Boolean)
      : []

    const where = {}
    if (q) {
      where[Op.or] = [
        { id: { [Op.iLike]: `%${q}%` } },
        { name: { [Op.iLike]: `%${q}%` } },
        { search_name: { [Op.iLike]: `%${q}%` } },
      ]
    }

    if (roleFilterValues.length > 0) {
      where.role = { [Op.in]: roleFilterValues }
    }

    try {
      const rows = await fastify.db.Users.findAll({
        where,
        attributes: ['id', 'name', 'search_name', 'email', 'role'],
        order: [['id', 'ASC']],
        limit,
      })

      return reply.send({ ok: true, data: rows })
    } catch (error) {
      return reply.code(400).send({ ok: false, message: error.message })
    }
  })
}
