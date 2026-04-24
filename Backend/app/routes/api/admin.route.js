import { Op } from 'sequelize'

function normalizeRole(value) {
  return String(value || '').trim().toLowerCase()
}

function isAdminRole(value) {
  return normalizeRole(value) === 'admin'
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim())
}

function toSafeName(value) {
  return String(value || '').trim()
}

async function writeAdminStatusAudit(fastify, payload) {
  if (!fastify.db?.DeployRequestAudits) {
    return
  }

  const actionAt = new Date()
  await fastify.db.DeployRequestAudits.create({
    request_id: payload.requestId,
    action: 'updated',
    actor: payload.actor || null,
    action_at: actionAt,
    requested_at: actionAt,
    completed_at: actionAt,
    assigned_to: payload.assignedTo || null,
    action_status: 'Admin Status Override',
    comment: payload.comment || null,
    description: payload.description,
    from_status: payload.fromStatus || null,
    to_status: payload.toStatus || null,
    changes: {
      adminOverride: true,
      reason: payload.reason || null,
    },
  })
}

export default async function adminRoutes(fastify) {
  fastify.addHook('preHandler', async (request, reply) => {
    if (!isAdminRole(request.user?.role)) {
      return reply.code(403).send({ ok: false, message: 'Forbidden: Admin only' })
    }
  })

  fastify.get('/setup/status-options', async () => {
    const statuses = Array.isArray(fastify.db?.choices?.deploy_request_status)
      ? fastify.db.choices.deploy_request_status
      : ['Draft', 'SA Review', 'Tech Lead Review', 'PM Review', 'Dev Deploy', 'SA Recheck', 'Completed', 'Rejected']

    const roles = Array.isArray(fastify.db?.choices?.user_role)
      ? fastify.db.choices.user_role
      : ['Dev', 'SA', 'Tech Lead', 'PM', 'Admin']

    return {
      ok: true,
      data: {
        statuses,
        roles,
      },
    }
  })

  fastify.get('/setup/users', async (request, reply) => {
    if (!fastify.db?.Users) {
      return reply.code(500).send({ ok: false, message: 'Users model is unavailable' })
    }

    const query = request.query || {}
    const q = typeof query.q === 'string' ? query.q.trim() : ''
    const limit = Math.min(Math.max(Number(query.limit) || 300, 1), 500)

    const where = {}
    if (q) {
      where[Op.or] = [
        { id: { [Op.iLike]: `%${q}%` } },
        { name: { [Op.iLike]: `%${q}%` } },
        { search_name: { [Op.iLike]: `%${q}%` } },
        { email: { [Op.iLike]: `%${q}%` } },
        { role: { [Op.iLike]: `%${q}%` } },
      ]
    }

    const rows = await fastify.db.Users.findAll({
      where,
      attributes: ['id', 'name', 'search_name', 'email', 'role'],
      order: [['id', 'ASC']],
      limit,
    })

    return reply.send({ ok: true, data: rows })
  })

  fastify.patch('/setup/users/:id', async (request, reply) => {
    if (!fastify.db?.Users) {
      return reply.code(500).send({ ok: false, message: 'Users model is unavailable' })
    }

    const id = String(request.params?.id || '').trim()
    if (!id) {
      return reply.code(400).send({ ok: false, message: 'Invalid user id' })
    }

    const row = await fastify.db.Users.findByPk(id)
    if (!row) {
      return reply.code(404).send({ ok: false, message: 'User not found' })
    }

    const body = request.body || {}
    const nextName = toSafeName(body.name)
    const nextSearchName = toSafeName(body.search_name)
    const nextEmail = toSafeName(body.email).toLowerCase()
    const nextRole = toSafeName(body.role)

    if (!nextName) {
      return reply.code(400).send({ ok: false, message: 'name is required' })
    }

    if (!nextEmail || !isValidEmail(nextEmail)) {
      return reply.code(400).send({ ok: false, message: 'email must be valid' })
    }

    const allowedRoles = Array.isArray(fastify.db?.choices?.user_role)
      ? fastify.db.choices.user_role
      : ['Dev', 'SA', 'Tech Lead', 'PM', 'Admin']

    if (!allowedRoles.includes(nextRole)) {
      return reply.code(400).send({ ok: false, message: `role must be one of: ${allowedRoles.join(', ')}` })
    }

    const duplicate = await fastify.db.Users.findOne({
      where: {
        id: {
          [Op.ne]: id,
        },
        email: nextEmail,
      },
      attributes: ['id'],
    })

    if (duplicate) {
      return reply.code(400).send({ ok: false, message: 'email is already used by another user' })
    }

    await row.update({
      name: nextName,
      search_name: nextSearchName || nextName,
      email: nextEmail,
      role: nextRole,
    })

    return reply.send({ ok: true, data: row })
  })

  fastify.get('/setup/deploy-requests', async (request, reply) => {
    if (!fastify.db?.DeployRequests) {
      return reply.code(500).send({ ok: false, message: 'DeployRequests model is unavailable' })
    }

    const query = request.query || {}
    const q = typeof query.q === 'string' ? query.q.trim() : ''
    const limit = Math.min(Math.max(Number(query.limit) || 200, 1), 500)

    const where = {}
    if (q) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${q}%` } },
        { module: { [Op.iLike]: `%${q}%` } },
        { requested_by: { [Op.iLike]: `%${q}%` } },
        { status: { [Op.iLike]: `%${q}%` } },
      ]
    }

    const rows = await fastify.db.DeployRequests.findAll({
      where,
      order: [['id', 'DESC']],
      limit,
    })

    return reply.send({ ok: true, data: rows })
  })

  fastify.patch('/setup/deploy-requests/:id/status', async (request, reply) => {
    if (!fastify.db?.DeployRequests) {
      return reply.code(500).send({ ok: false, message: 'DeployRequests model is unavailable' })
    }

    const id = Number(request.params?.id)
    if (!Number.isInteger(id) || id <= 0) {
      return reply.code(400).send({ ok: false, message: 'Invalid request id' })
    }

    const body = request.body || {}
    const nextStatus = String(body.status || '').trim()
    const reason = String(body.reason || '').trim()
    if (!nextStatus) {
      return reply.code(400).send({ ok: false, message: 'status is required' })
    }

    const allowedStatuses = Array.isArray(fastify.db?.choices?.deploy_request_status)
      ? fastify.db.choices.deploy_request_status
      : ['Draft', 'SA Review', 'Tech Lead Review', 'PM Review', 'Dev Deploy', 'SA Recheck', 'Completed', 'Rejected']

    if (!allowedStatuses.includes(nextStatus)) {
      return reply.code(400).send({ ok: false, message: `status must be one of: ${allowedStatuses.join(', ')}` })
    }

    const row = await fastify.db.DeployRequests.findByPk(id)
    if (!row) {
      return reply.code(404).send({ ok: false, message: 'Deploy request not found' })
    }

    const fromStatus = row.status
    await row.update({ status: nextStatus })

    await writeAdminStatusAudit(fastify, {
      requestId: row.id,
      actor: String(request.user?.sub || '').trim() || null,
      assignedTo: row.requested_by || null,
      fromStatus,
      toStatus: row.status,
      reason,
      description: `Admin changed request ${row.id} status from ${fromStatus || 'N/A'} to ${row.status}.`,
      comment: reason || null,
    })

    return reply.send({ ok: true, data: row })
  })
}
