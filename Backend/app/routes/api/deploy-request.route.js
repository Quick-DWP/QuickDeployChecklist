import { Op } from 'sequelize'

const WORKFLOW_ROLES = ['Dev', 'SA', 'Tech Lead', 'PM']
const SA_ACTOR_ROLES = ['SA', 'Tech Lead', 'PM']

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

function requireRole(request, reply, allowedRoles) {
  const role = request.user?.role
  if (!hasRole(role, allowedRoles)) {
    reply.code(403).send({
      ok: false,
      message: `Forbidden: allowed role(s) ${allowedRoles.join(', ')}`,
    })
    return false
  }
  return true
}

function toBool(value, fallback = false) {
  if (typeof value === 'boolean') {
    return value
  }
  return fallback
}

function hasAtLeastOneTestingOption(testNewData, testOldData, regression) {
  return toBool(testNewData) || toBool(testOldData) || toBool(regression)
}

function hasAllBooleanTestingDecisions(testNewData, testOldData, regression) {
  return typeof testNewData === 'boolean' && typeof testOldData === 'boolean' && typeof regression === 'boolean'
}

function hasMeaningfulRollbackPlan(value) {
  const text = String(value || '').trim()
  return Boolean(text && text !== '-')
}

function splitSystemModule(value) {
  if (typeof value !== 'string') {
    return { system: 'Integration', module: 'General' }
  }

  const [systemRaw, moduleRaw] = value.split(',').map((item) => item.trim())
  return {
    system: systemRaw || 'Integration',
    module: moduleRaw || systemRaw || 'General'
  }
}

function resolveAllowedSystem(rawSystem) {
  const allowed = ['Power Apps', 'BC', 'Integration']
  if (allowed.includes(rawSystem)) {
    return rawSystem
  }

  const normalized = String(rawSystem || '').toLowerCase()
  if (normalized.includes('power')) return 'Power Apps'
  if (normalized.includes('bc')) return 'BC'
  return 'Integration'
}

function normalizeEnvironmentValues(rawEnvironment) {
  const allowed = ['Dev', 'UAT', 'Prod']

  const values = Array.isArray(rawEnvironment)
    ? rawEnvironment
    : String(rawEnvironment || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)

  const uniqueValues = [...new Set(values)]
  const filtered = uniqueValues.filter((item) => allowed.includes(item))
  return filtered.length > 0 ? filtered : ['Dev']
}

function toTextOrEmpty(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function toActionLabel(action) {
  if (!action) return 'Updated'
  return String(action)
    .replaceAll('_', ' ')
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function buildAuditDescription(payload) {
  const explicit = toTextOrEmpty(payload.description)
  if (explicit) {
    return explicit
  }

  const fromStatus = payload.fromStatus || 'N/A'
  const toStatus = payload.toStatus || 'N/A'
  const actionLabel = toActionLabel(payload.actionStatus || payload.action)

  return `${actionLabel}: request ${payload.requestId} moved from ${fromStatus} to ${toStatus}.`
}

async function writeAudit(fastify, payload) {
  if (!fastify.db?.DeployRequestAudits) {
    return
  }

  const actionAt = payload.actionAt || new Date()
  const comment = toTextOrEmpty(payload.comment)
    || toTextOrEmpty(payload.changes?.approvalComment)
    || null
  const description = buildAuditDescription(payload)

  await fastify.db.DeployRequestAudits.create({
    request_id: payload.requestId,
    action: payload.action,
    actor: payload.actor || null,
    action_at: actionAt,
    requested_at: payload.requestedAt || actionAt,
    completed_at: payload.completedAt || actionAt,
    assigned_to: payload.assignedTo || null,
    action_status: payload.actionStatus || toActionLabel(payload.action),
    comment,
    description,
    from_status: payload.fromStatus || null,
    to_status: payload.toStatus || null,
    changes: payload.changes || null,
  })
}

async function sendSaSubmissionToApprovalFlow(fastify, payload) {
  const flowUrl = String(fastify.config?.integrations?.sa_approval_flow_url || '').trim()
  if (!flowUrl) {
    return { sent: false, reason: 'missing_flow_url' }
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)

  try {
    const response = await fetch(flowUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })

    const responseText = await response.text()
    return {
      sent: response.ok,
      status: response.status,
      body: responseText,
    }
  } catch (error) {
    fastify.log?.warn?.({ err: error }, 'Failed to call SA approval flow webhook')
    return {
      sent: false,
      reason: error?.name === 'AbortError' ? 'timeout' : (error?.message || 'request_failed'),
    }
  } finally {
    clearTimeout(timeout)
  }
}

async function sendNotifyToFlow(fastify, payload) {
  const flowUrl = String(fastify.config?.integrations?.notify_flow_url || '').trim()
  if (!flowUrl) {
    return { sent: false, reason: 'missing_flow_url' }
  }

  const recipient = String(payload?.recipient || '').trim().toLowerCase()
  const description = String(payload?.description || '').trim()
  const url = String(payload?.url || '').trim()

  if (!recipient || !description || !url) {
    return { sent: false, reason: 'invalid_payload' }
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)

  try {
    const response = await fetch(flowUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        recipient,
        description,
        url,
      }),
      signal: controller.signal,
    })

    const responseText = await response.text()
    return {
      sent: response.ok,
      status: response.status,
      body: responseText,
    }
  } catch (error) {
    fastify.log?.warn?.({ err: error }, 'Failed to call notify flow webhook')
    return {
      sent: false,
      reason: error?.name === 'AbortError' ? 'timeout' : (error?.message || 'request_failed'),
    }
  } finally {
    clearTimeout(timeout)
  }
}

async function findUserByIdWithEmail(fastify, userId) {
  const id = String(userId || '').trim()
  if (!id || !fastify.db?.Users) {
    return null
  }

  const row = await fastify.db.Users.findByPk(id, {
    attributes: ['id', 'name', 'search_name', 'email', 'role'],
  })

  if (!row) {
    return null
  }

  const email = String(row.email || '').trim().toLowerCase()
  if (!email) {
    return null
  }

  return {
    id: row.id,
    name: row.search_name || row.name || row.id,
    role: row.role,
    email,
  }
}

function resolveNotifyUrl(formLinks, toStatus) {
  const status = String(toStatus || '').trim()
  if (status === 'SA Review' || status === 'SA Recheck') {
    return formLinks.sa_checklist_url
  }
  return formLinks.history_url
}

function buildNotifyDescription({ row, fromStatus, toStatus }) {
  const id = row?.id || '-'
  const name = row?.name || '-'
  const to = String(toStatus || '').trim()
  const from = String(fromStatus || '').trim() || 'N/A'

  if (to === 'SA Review') {
    return `Deploy request ${id} (${name}): please test checklist items, record SA results, and submit to Tech Lead Review.`
  }

  if (to === 'Tech Lead Review') {
    return `Deploy request ${id} (${name}): please perform Tech Lead review and approve or reject.`
  }

  if (to === 'PM Review') {
    return `Deploy request ${id} (${name}): please perform PM review and approve or reject.`
  }

  if (to === 'Dev Deploy') {
    return `Deploy request ${id} (${name}) approved by Tech Lead and PM: please deploy and mark as Deployed.`
  }

  if (to === 'SA Recheck') {
    return `Deploy request ${id} (${name}) marked as deployed: please perform SA recheck and submit final result.`
  }

  if (to === 'Rejected') {
    return `Deploy request ${id} (${name}) was rejected from ${from}: please revise details and resubmit the request.`
  }

  if (to === 'Draft') {
    return `Deploy request ${id} (${name}) returned to Draft: please update details and submit again when ready.`
  }

  if (to === 'Completed') {
    return `Deploy request ${id} (${name}) is completed after SA recheck.`
  }

  return `Deploy request ${id} (${name}) moved from ${from} to ${to || 'N/A'}.`
}

async function resolveNotifyRecipient(fastify, row, toStatus) {
  const status = String(toStatus || '').trim()
  if (!status) {
    return null
  }

  if (status === 'SA Review' || status === 'SA Recheck') {
    return findUserByIdWithEmail(fastify, row?.sa_review_by)
  }

  if (status === 'Dev Deploy' || status === 'Rejected' || status === 'Completed' || status === 'Draft') {
    return findUserByIdWithEmail(fastify, row?.requested_by)
  }

  if (status === 'Tech Lead Review' || status === 'PM Review') {
    const receivers = await lookupApprovalReceivers(fastify)
    if (status === 'Tech Lead Review') {
      return receivers.techLead
    }
    return receivers.pm
  }

  return null
}

async function lookupApprovalReceivers(fastify) {
  if (!fastify.db?.Users) {
    return {
      techLead: null,
      pm: null,
    }
  }

  const [techLead, pm] = await Promise.all([
    fastify.db.Users.findOne({
      where: {
        role: 'Tech Lead',
        email: {
          [Op.ne]: null,
        },
      },
      attributes: ['id', 'name', 'search_name', 'email', 'role'],
      order: [['id', 'ASC']],
    }),
    fastify.db.Users.findOne({
      where: {
        role: 'PM',
        email: {
          [Op.ne]: null,
        },
      },
      attributes: ['id', 'name', 'search_name', 'email', 'role'],
      order: [['id', 'ASC']],
    }),
  ])

  const toReceiver = (user) => {
    if (!user) {
      return null
    }

    return {
      id: user.id,
      name: user.search_name || user.name || user.id,
      role: user.role,
      email: String(user.email || '').trim().toLowerCase(),
    }
  }

  return {
    techLead: toReceiver(techLead),
    pm: toReceiver(pm),
  }
}

function buildApprovalDetailsMarkdown(row, formLinks) {
  const lines = [
    `Request ID: ${row.id}`,
    `Name: ${row.name || '-'}`,
    `Status: ${row.status || '-'}`,
    `System/Module: ${(row.system || '-')}/${(row.module || '-')}`,
    `Environment: ${row.environment || '-'}`,
    `Type: ${row.deployment_type || '-'}`,
    `Risk: ${row.risk_level || '-'}`,
    '',
    `Open SA Checklist: ${formLinks.sa_checklist_url}`,
  ]

  return lines.join('\n')
}

function resolveAppBaseUrl(fastify, request) {
  const configured = String(fastify.config?.integrations?.app_form_base_url || '').trim()
  if (configured) {
    return configured.replace(/\/$/, '')
  }

  const forwardedProto = String(request.headers['x-forwarded-proto'] || '').trim()
  const forwardedHost = String(request.headers['x-forwarded-host'] || '').trim()
  if (forwardedProto && forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`.replace(/\/$/, '')
  }

  const origin = String(request.headers.origin || '').trim()
  if (origin) {
    return origin.replace(/\/$/, '')
  }

  const port = Number(fastify.config?.app?.port) || 9001
  return `http://localhost:${port}`
}

function buildFormLinks(fastify, request, requestId) {
  const baseUrl = resolveAppBaseUrl(fastify, request)
  const build = (mode) => `${baseUrl}/form?${new URLSearchParams({
    requestId: String(requestId),
    mode,
  }).toString()}`

  return {
    base_url: baseUrl,
    form_url: build('history'),
    history_url: build('history'),
    sa_checklist_url: build('sa-checklist'),
  }
}

export default async function deployRequestRoutes(fastify) {
  fastify.get('/', async (request, reply) => {
    if (!requireRole(request, reply, WORKFLOW_ROLES)) {
      return
    }

    if (!fastify.db?.DeployRequests) {
      return reply.code(500).send({ ok: false, message: 'DeployRequests model is unavailable' })
    }

    const query = request.query || {}
    const limit = Math.min(Math.max(Number(query.limit) || 25, 1), 100)
    const offset = Math.max(Number(query.offset) || 0, 0)
    const status = typeof query.status === 'string' ? query.status.trim() : ''
    const q = typeof query.q === 'string' ? query.q.trim() : ''

    const where = {}

    if (status) {
      where.status = status
    }

    try {
      const queryWhere = { ...where }

      if (q) {
        const orFilters = [
          { name: { [Op.iLike]: `%${q}%` } },
          { module: { [Op.iLike]: `%${q}%` } },
          { requested_by: { [Op.iLike]: `%${q}%` } },
          { sa_review_by: { [Op.iLike]: `%${q}%` } },
        ]

        if (fastify.db?.Users) {
          const matchedUsers = await fastify.db.Users.findAll({
            where: {
              [Op.or]: [
                { id: { [Op.iLike]: `%${q}%` } },
                { name: { [Op.iLike]: `%${q}%` } },
                { search_name: { [Op.iLike]: `%${q}%` } },
              ],
            },
            attributes: ['id'],
            limit: 300,
          })

          const matchedUserIds = matchedUsers.map((user) => user.id)
          if (matchedUserIds.length > 0) {
            orFilters.push({
              requested_by: {
                [Op.in]: matchedUserIds,
              },
            })
            orFilters.push({
              sa_review_by: {
                [Op.in]: matchedUserIds,
              },
            })
          }
        }

        queryWhere[Op.or] = orFilters
      }

      const { rows, count } = await fastify.db.DeployRequests.findAndCountAll({
        where: queryWhere,
        order: [
          ['requested_date', 'DESC'],
          ['id', 'DESC']
        ],
        limit,
        offset,
      })

      const userDisplayById = new Map()
      const relatedUserIds = [
        ...new Set(
          rows
            .flatMap((row) => [row.requested_by, row.sa_review_by])
            .map((value) => String(value || '').trim())
            .filter(Boolean)
        ),
      ]

      if (relatedUserIds.length > 0 && fastify.db?.Users) {
        const userRows = await fastify.db.Users.findAll({
          where: {
            id: {
              [Op.in]: relatedUserIds,
            },
          },
          attributes: ['id', 'name', 'search_name'],
        })

        for (const item of userRows) {
          userDisplayById.set(item.id, item.search_name || item.name || item.id)
        }
      }

      const data = rows.map((row) => {
        const plain = row.toJSON()
        const requestedBy = String(plain.requested_by || '')
        const saReviewBy = String(plain.sa_review_by || '')
        return {
          ...plain,
          requested_by_name: userDisplayById.get(requestedBy) || requestedBy,
          sa_review_by_name: saReviewBy ? (userDisplayById.get(saReviewBy) || saReviewBy) : '',
        }
      })

      return reply.send({
        ok: true,
        data,
        meta: {
          total: count,
          limit,
          offset,
        }
      })
    } catch (error) {
      return reply.code(400).send({ ok: false, message: error.message })
    }
  })

  fastify.get('/:id', async (request, reply) => {
    if (!requireRole(request, reply, WORKFLOW_ROLES)) {
      return
    }

    if (!fastify.db?.DeployRequests) {
      return reply.code(500).send({ ok: false, message: 'DeployRequests model is unavailable' })
    }

    const id = Number(request.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return reply.code(400).send({ ok: false, message: 'Invalid request id' })
    }

    try {
      const row = await fastify.db.DeployRequests.findByPk(id)
      if (!row) {
        return reply.code(404).send({ ok: false, message: 'Deploy request not found' })
      }

      return reply.send({ ok: true, data: row })
    } catch (error) {
      return reply.code(400).send({ ok: false, message: error.message })
    }
  })

  fastify.get('/:id/audits', async (request, reply) => {
    if (!requireRole(request, reply, WORKFLOW_ROLES)) {
      return
    }

    if (!fastify.db?.DeployRequestAudits) {
      return reply.code(500).send({ ok: false, message: 'DeployRequestAudits model is unavailable' })
    }

    const id = Number(request.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return reply.code(400).send({ ok: false, message: 'Invalid request id' })
    }

    try {
      const rows = await fastify.db.DeployRequestAudits.findAll({
        where: { request_id: id },
        order: [
          ['action_at', 'DESC'],
          ['id', 'DESC']
        ],
      })

      const plainRows = rows.map((row) => row.toJSON())
      const relatedUserIds = [
        ...new Set(
          plainRows
            .flatMap((item) => [item.actor, item.assigned_to])
            .map((value) => String(value || '').trim())
            .filter(Boolean)
        ),
      ]

      const userDisplayById = new Map()
      if (relatedUserIds.length > 0 && fastify.db?.Users) {
        const userRows = await fastify.db.Users.findAll({
          where: {
            id: {
              [Op.in]: relatedUserIds,
            },
          },
          attributes: ['id', 'name', 'search_name'],
        })

        for (const user of userRows) {
          userDisplayById.set(user.id, user.search_name || user.name || user.id)
        }
      }

      const data = plainRows.map((item) => {
        const actor = String(item.actor || '').trim()
        const assignedTo = String(item.assigned_to || '').trim()

        return {
          ...item,
          actor_name: actor ? (userDisplayById.get(actor) || actor) : '',
          assigned_to_name: assignedTo ? (userDisplayById.get(assignedTo) || assignedTo) : '',
        }
      })

      return reply.send({ ok: true, data })
    } catch (error) {
      return reply.code(400).send({ ok: false, message: error.message })
    }
  })

  fastify.post('/', async (request, reply) => {
    if (!requireRole(request, reply, ['Dev', 'Tech Lead'])) {
      return
    }

    if (!fastify.db?.DeployRequests) {
      return reply.code(500).send({ ok: false, message: 'DeployRequests model is unavailable' })
    }

    const currentUserId = String(request.user?.sub || '').trim()
    if (!currentUserId) {
      return reply.code(401).send({ ok: false, message: 'Unauthorized user context' })
    }

    const body = request.body || {}
    const isSubmit = body.submit !== false
    const requestName = typeof body.requestName === 'string' ? body.requestName.trim() : ''
    const { system, module } = splitSystemModule(body.systemModule)
    const requestedSaAssignee = typeof body.saSubmitBy === 'string' ? body.saSubmitBy.trim() : ''

    if (isSubmit && !requestName) {
      return reply.code(400).send({ ok: false, message: 'Request Name is required.' })
    }

    if (isSubmit && !requestedSaAssignee) {
      return reply.code(400).send({ ok: false, message: 'SA assignee is required.' })
    }

    let saReviewBy = null
    if (requestedSaAssignee) {
      if (!fastify.db?.Users) {
        return reply.code(500).send({ ok: false, message: 'Users model is unavailable for SA assignment' })
      }

      const assignee = await fastify.db.Users.findByPk(requestedSaAssignee)
      if (!assignee) {
        return reply.code(400).send({ ok: false, message: 'Assigned SA user not found' })
      }

      if (!hasRole(assignee.role, SA_ACTOR_ROLES)) {
        return reply.code(400).send({ ok: false, message: 'Assigned SA must have role SA, Tech Lead, or PM' })
      }

      saReviewBy = assignee.id
    }

    if (isSubmit && !hasAtLeastOneTestingOption(body.testNewData, body.testOldData, body.regression)) {
      return reply.code(400).send({
        ok: false,
        message: 'Section 4 Testing requires at least one checked option.'
      })
    }

    const description = typeof body.description === 'string' ? body.description.trim() : ''
    if (isSubmit && !description) {
      return reply.code(400).send({ ok: false, message: 'Description is required.' })
    }

    const rollbackPlan = typeof body.rollbackPlan === 'string' ? body.rollbackPlan.trim() : ''
    if (isSubmit && !hasMeaningfulRollbackPlan(rollbackPlan)) {
      return reply.code(400).send({ ok: false, message: 'Rollback Plan is required.' })
    }

    const environmentValues = normalizeEnvironmentValues(body.environment)

    const payload = {
      name: requestName,
      system: resolveAllowedSystem(system),
      module,
      environment: environmentValues.join(','),
      version_no: body.versionNo || '0.0.1',
      deployment_type: body.deployType || 'Hotfix',
      description,
      change_impact: Array.isArray(body.changeImpact) && body.changeImpact.length > 0 ? body.changeImpact : ['Code'],
      is_db_changed: body.dbImpact === 'Y',
      db_default_handled: body.tableFieldChange === 'Y',
      old_data_compatible: body.oldDataCompatible === 'Y',
      logic_impact: body.logicImpact === 'Y',
      has_fallback_logic: body.fallbackLogic === 'Y',
      report_tested_old_data: body.reportTested === 'Y',
      test_new_data: toBool(body.testNewData),
      test_old_data: toBool(body.testOldData),
      regression_tested: toBool(body.regression),
      risk_level: body.riskLevel || 'Low',
      rollback_plan: body.rollbackPlan || '-',
      status: isSubmit ? 'SA Review' : 'Draft',
      requested_by: currentUserId,
      sa_review_by: saReviewBy,
      requested_date: new Date()
    }

    try {
      const created = await fastify.db.DeployRequests.create(payload)

      await writeAudit(fastify, {
        requestId: created.id,
        action: 'created',
        actor: currentUserId,
        fromStatus: null,
        toStatus: payload.status,
        assignedTo: payload.sa_review_by || null,
        actionStatus: isSubmit ? 'Submit Request' : 'Save Draft',
        description: isSubmit
          ? `New deploy request submitted by ${currentUserId} and assigned to ${payload.sa_review_by || 'N/A'} for SA Review.`
          : `Draft deploy request created by ${currentUserId}.`,
        changes: {
          requestName: payload.name,
          environment: payload.environment,
          deploymentType: payload.deployment_type,
          riskLevel: payload.risk_level,
        }
      })

      let notifyFlowResult = null
      if (isSubmit) {
        const formLinks = buildFormLinks(fastify, request, created.id)
        const recipient = await resolveNotifyRecipient(fastify, created, created.status)
        if (recipient?.email) {
          notifyFlowResult = await sendNotifyToFlow(fastify, {
            recipient: recipient.email,
            description: buildNotifyDescription({ row: created, fromStatus: null, toStatus: created.status }),
            url: resolveNotifyUrl(formLinks, created.status),
          })
        }
      }

      return reply.code(201).send({
        ok: true,
        message: isSubmit ? 'Deploy request submitted' : 'Deploy request draft saved',
        data: created,
        notification_flow: notifyFlowResult,
      })
    } catch (error) {
      return reply.code(400).send({
        ok: false,
        message: error.message
      })
    }
  })

  fastify.patch('/:id', async (request, reply) => {
    if (!requireRole(request, reply, ['Dev', 'Tech Lead'])) {
      return
    }

    if (!fastify.db?.DeployRequests) {
      return reply.code(500).send({ ok: false, message: 'DeployRequests model is unavailable' })
    }

    const currentUserId = String(request.user?.sub || '').trim()
    if (!currentUserId) {
      return reply.code(401).send({ ok: false, message: 'Unauthorized user context' })
    }

    const id = Number(request.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return reply.code(400).send({ ok: false, message: 'Invalid request id' })
    }

    const body = request.body || {}
    const isSubmit = body.submit !== false
    const requestName = typeof body.requestName === 'string' ? body.requestName.trim() : ''
    const { system, module } = splitSystemModule(body.systemModule)
    const requestedSaAssignee = typeof body.saSubmitBy === 'string' ? body.saSubmitBy.trim() : ''

    if (isSubmit && !requestName) {
      return reply.code(400).send({ ok: false, message: 'Request Name is required.' })
    }

    if (isSubmit && !requestedSaAssignee) {
      return reply.code(400).send({ ok: false, message: 'SA assignee is required.' })
    }

    if (isSubmit && !hasAtLeastOneTestingOption(body.testNewData, body.testOldData, body.regression)) {
      return reply.code(400).send({
        ok: false,
        message: 'Section 4 Testing requires at least one checked option.'
      })
    }

    const description = typeof body.description === 'string' ? body.description.trim() : ''
    if (isSubmit && !description) {
      return reply.code(400).send({ ok: false, message: 'Description is required.' })
    }

    try {
      const row = await fastify.db.DeployRequests.findByPk(id)
      if (!row) {
        return reply.code(404).send({ ok: false, message: 'Deploy request not found' })
      }

      if (row.requested_by !== currentUserId && !hasRole(request.user?.role, ['Tech Lead'])) {
        return reply.code(403).send({ ok: false, message: `Only requester (${row.requested_by}) or Tech Lead can update this request` })
      }

      if (row.status === 'SA Review') {
        return reply.code(400).send({
          ok: false,
          message: 'Request is pending SA review. Pull back to Draft before editing.',
        })
      }

      let saReviewBy = row.sa_review_by
      if (requestedSaAssignee) {
        if (!fastify.db?.Users) {
          return reply.code(500).send({ ok: false, message: 'Users model is unavailable for SA assignment' })
        }

        const assignee = await fastify.db.Users.findByPk(requestedSaAssignee)
        if (!assignee) {
          return reply.code(400).send({ ok: false, message: 'Assigned SA user not found' })
        }

        if (!hasRole(assignee.role, SA_ACTOR_ROLES)) {
          return reply.code(400).send({ ok: false, message: 'Assigned SA must have role SA, Tech Lead, or PM' })
        }

        saReviewBy = assignee.id
      }

      const fromStatus = row.status
      const environmentValues = normalizeEnvironmentValues(body.environment)
      const nextStatus = isSubmit ? 'SA Review' : row.status
      const rollbackPlan = typeof body.rollbackPlan === 'string' ? body.rollbackPlan.trim() : ''
      const resolvedRollbackPlan = rollbackPlan || row.rollback_plan

      if (isSubmit && !hasMeaningfulRollbackPlan(resolvedRollbackPlan)) {
        return reply.code(400).send({ ok: false, message: 'Rollback Plan is required.' })
      }

      await row.update({
        name: requestName || row.name,
        system: resolveAllowedSystem(system || row.system),
        module: module || row.module,
        environment: environmentValues.join(','),
        version_no: body.versionNo || row.version_no,
        deployment_type: body.deployType || row.deployment_type,
        description: description || row.description,
        change_impact: Array.isArray(body.changeImpact) && body.changeImpact.length > 0 ? body.changeImpact : row.change_impact,
        is_db_changed: body.dbImpact === 'Y',
        db_default_handled: body.tableFieldChange === 'Y',
        old_data_compatible: body.oldDataCompatible === 'Y',
        logic_impact: body.logicImpact === 'Y',
        has_fallback_logic: body.fallbackLogic === 'Y',
        report_tested_old_data: body.reportTested === 'Y',
        test_new_data: toBool(body.testNewData),
        test_old_data: toBool(body.testOldData),
        regression_tested: toBool(body.regression),
        risk_level: body.riskLevel || row.risk_level,
        rollback_plan: resolvedRollbackPlan,
        sa_review_by: saReviewBy,
        status: nextStatus,
      })

      await writeAudit(fastify, {
        requestId: row.id,
        action: 'updated',
        actor: currentUserId,
        fromStatus,
        toStatus: row.status,
        assignedTo: row.sa_review_by || null,
        actionStatus: isSubmit ? 'Submit Request Update' : 'Save Draft Update',
        description: isSubmit
          ? `Request updated and submitted by ${currentUserId}; status is now ${row.status}.`
          : `Request draft updated by ${currentUserId}.`,
        changes: {
          saveMode: isSubmit ? 'submit' : 'draft',
        },
      })

      let notifyFlowResult = null
      if (isSubmit) {
        const formLinks = buildFormLinks(fastify, request, row.id)
        const recipient = await resolveNotifyRecipient(fastify, row, row.status)
        if (recipient?.email) {
          notifyFlowResult = await sendNotifyToFlow(fastify, {
            recipient: recipient.email,
            description: buildNotifyDescription({ row, fromStatus, toStatus: row.status }),
            url: resolveNotifyUrl(formLinks, row.status),
          })
        }
      }

      return reply.send({
        ok: true,
        message: isSubmit ? 'Deploy request submitted' : 'Deploy request draft saved',
        data: row,
        notification_flow: notifyFlowResult,
      })
    } catch (error) {
      return reply.code(400).send({ ok: false, message: error.message })
    }
  })

  fastify.patch('/:id/sa-checklist', async (request, reply) => {
    if (!requireRole(request, reply, SA_ACTOR_ROLES)) {
      return
    }

    if (!fastify.db?.DeployRequests) {
      return reply.code(500).send({ ok: false, message: 'DeployRequests model is unavailable' })
    }

    const currentUserId = String(request.user?.sub || '').trim()
    if (!currentUserId) {
      return reply.code(401).send({ ok: false, message: 'Unauthorized user context' })
    }

    const id = Number(request.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return reply.code(400).send({ ok: false, message: 'Invalid request id' })
    }

    const body = request.body || {}

    const isSubmit = body.submit !== false

    if (isSubmit && !hasAllBooleanTestingDecisions(body.saTestNewData, body.saTestOldData, body.saRegression)) {
      return reply.code(400).send({
        ok: false,
        message: 'SA Testing requires Pass/Fail decision for every row.'
      })
    }

    try {
      const row = await fastify.db.DeployRequests.findByPk(id)
      if (!row) {
        return reply.code(404).send({ ok: false, message: 'Deploy request not found' })
      }

      if (isSubmit && row.status !== 'SA Review') {
        return reply.code(400).send({
          ok: false,
          message: `SA checklist submit is only allowed in SA Review status (current: ${row.status || '-'})`,
        })
      }

      if (!isSubmit && row.status !== 'SA Review') {
        return reply.code(400).send({
          ok: false,
          message: `SA checklist save is only allowed in SA Review status (current: ${row.status || '-'})`,
        })
      }

      if (row.sa_review_by && row.sa_review_by !== currentUserId) {
        return reply.code(403).send({ ok: false, message: `Only assigned SA (${row.sa_review_by}) can submit SA checklist` })
      }

      const fromStatus = row.status

      const saUpdatePayload = {
        sa_is_db_changed: body.saDbImpact === 'Y',
        sa_old_data_compatible: body.saOldDataCompatible === 'Y',
        sa_logic_impact: body.saLogicImpact === 'Y',
        sa_has_fallback_logic: body.saFallbackLogic === 'Y',
        sa_report_tested_old_data: body.saReportTested === 'Y',
        sa_test_new_data: toBool(body.saTestNewData),
        sa_test_old_data: toBool(body.saTestOldData),
        sa_regression_tested: toBool(body.saRegression),
        sa_review_by: currentUserId,
        sa_review_date: new Date(),
      }

      if (isSubmit) {
        saUpdatePayload.status = 'Tech Lead Review'
      }

      await row.update(saUpdatePayload)

      await writeAudit(fastify, {
        requestId: row.id,
        action: isSubmit ? 'sa_checklist_submitted' : 'updated',
        actor: currentUserId,
        fromStatus,
        toStatus: row.status,
        assignedTo: isSubmit ? 'Tech Lead' : (row.sa_review_by || null),
        actionStatus: isSubmit ? 'Submit SA Checklist' : 'Save SA Checklist Draft',
        description: isSubmit
          ? `SA checklist submitted by ${currentUserId}; request moved to ${row.status}.`
          : `SA checklist draft saved by ${currentUserId}.`,
        changes: {
          saveMode: isSubmit ? 'submit' : 'draft',
          saDbImpact: row.sa_is_db_changed,
          saOldDataCompatible: row.sa_old_data_compatible,
          saLogicImpact: row.sa_logic_impact,
          saFallbackLogic: row.sa_has_fallback_logic,
          saReportTested: row.sa_report_tested_old_data,
          saTestNewData: row.sa_test_new_data,
          saTestOldData: row.sa_test_old_data,
          saRegression: row.sa_regression_tested,
        }
      })

      let approvalFlowResult = null
      let notifyFlowResult = null
      if (isSubmit) {
        const formLinks = buildFormLinks(fastify, request, row.id)
        const approvalReceivers = await lookupApprovalReceivers(fastify)
        const assignedTo = String(
          fastify.config?.integrations?.approval_test_assigned_to
          || approvalReceivers.techLead?.email
          || ''
        ).trim().toLowerCase()

        const approvalTitle = `[${row.environment || 'Env'}] ${row.name || `Deploy Request #${row.id}`} - Tech Lead Approval`
        const approvalDetails = buildApprovalDetailsMarkdown(row, formLinks)

        if (assignedTo) {
          approvalFlowResult = await sendSaSubmissionToApprovalFlow(fastify, {
            title: approvalTitle,
            assigned_to: assignedTo,
            details: approvalDetails,
          })
        } else {
          approvalFlowResult = {
            sent: false,
            reason: 'missing_assigned_to',
          }
        }

        const recipient = await resolveNotifyRecipient(fastify, row, row.status)
        if (recipient?.email) {
          notifyFlowResult = await sendNotifyToFlow(fastify, {
            recipient: recipient.email,
            description: buildNotifyDescription({ row, fromStatus, toStatus: row.status }),
            url: resolveNotifyUrl(formLinks, row.status),
          })
        }
      }

      return reply.send({
        ok: true,
        message: isSubmit ? 'SA checklist submitted' : 'SA checklist draft saved',
        data: row,
        approval_flow: approvalFlowResult,
        notification_flow: notifyFlowResult,
      })
    } catch (error) {
      return reply.code(400).send({ ok: false, message: error.message })
    }
  })

  fastify.patch('/:id/workflow-action', async (request, reply) => {
    if (!requireRole(request, reply, WORKFLOW_ROLES)) {
      return
    }

    if (!fastify.db?.DeployRequests) {
      return reply.code(500).send({ ok: false, message: 'DeployRequests model is unavailable' })
    }

    const currentUserId = String(request.user?.sub || '').trim()
    if (!currentUserId) {
      return reply.code(401).send({ ok: false, message: 'Unauthorized user context' })
    }

    const id = Number(request.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return reply.code(400).send({ ok: false, message: 'Invalid request id' })
    }

    const action = String(request.body?.action || '').trim()
    if (!action) {
      return reply.code(400).send({ ok: false, message: 'action is required' })
    }

    try {
      const row = await fastify.db.DeployRequests.findByPk(id)
      if (!row) {
        return reply.code(404).send({ ok: false, message: 'Deploy request not found' })
      }

      const fromStatus = row.status
      const role = String(request.user?.role || '')
      let nextStatus = ''
      const updates = {}

      if (action === 'tech_lead_approve') {
        if (!hasRole(role, ['Tech Lead'])) {
          return reply.code(403).send({ ok: false, message: 'Only Tech Lead can approve Tech Lead review' })
        }
        if (row.status !== 'Tech Lead Review') {
          return reply.code(400).send({ ok: false, message: 'Request is not in Tech Lead Review status' })
        }
        nextStatus = 'PM Review'
        updates.lead_tech_approve_by = currentUserId
        updates.lead_tech_approve_date = new Date()
      } else if (action === 'tech_lead_reject') {
        if (!hasRole(role, ['Tech Lead'])) {
          return reply.code(403).send({ ok: false, message: 'Only Tech Lead can reject Tech Lead review' })
        }
        if (row.status !== 'Tech Lead Review') {
          return reply.code(400).send({ ok: false, message: 'Request is not in Tech Lead Review status' })
        }
        nextStatus = 'Rejected'
        updates.lead_tech_approve_by = currentUserId
        updates.lead_tech_approve_date = new Date()
      } else if (action === 'pm_approve') {
        if (!hasRole(role, ['PM'])) {
          return reply.code(403).send({ ok: false, message: 'Only PM can approve PM review' })
        }
        if (row.status !== 'PM Review') {
          return reply.code(400).send({ ok: false, message: 'Request is not in PM Review status' })
        }
        nextStatus = 'Dev Deploy'
        updates.approved_by = currentUserId
        updates.approved_date = new Date()
      } else if (action === 'pm_reject') {
        if (!hasRole(role, ['PM'])) {
          return reply.code(403).send({ ok: false, message: 'Only PM can reject PM review' })
        }
        if (row.status !== 'PM Review') {
          return reply.code(400).send({ ok: false, message: 'Request is not in PM Review status' })
        }
        nextStatus = 'Rejected'
        updates.approved_by = currentUserId
        updates.approved_date = new Date()
      } else if (action === 'dev_deploy_submit') {
        if (!hasRole(role, ['Dev', 'Tech Lead'])) {
          return reply.code(403).send({ ok: false, message: 'Only Dev or Tech Lead can submit deployed update' })
        }
        if (row.status !== 'Dev Deploy') {
          return reply.code(400).send({ ok: false, message: 'Request is not in Dev Deploy status' })
        }
        nextStatus = 'SA Recheck'
      } else if (action === 'sa_recheck_submit') {
        if (!hasRole(role, SA_ACTOR_ROLES)) {
          return reply.code(403).send({ ok: false, message: 'Only SA, Tech Lead, or PM can submit SA recheck' })
        }
        if (row.status !== 'SA Recheck') {
          return reply.code(400).send({ ok: false, message: 'Request is not in SA Recheck status' })
        }
        if (row.sa_review_by && row.sa_review_by !== currentUserId) {
          return reply.code(403).send({ ok: false, message: `Only assigned SA (${row.sa_review_by}) can submit SA recheck` })
        }
        nextStatus = 'Completed'
        updates.sa_review_by = currentUserId
        updates.sa_review_date = new Date()
      } else if (action === 'dev_resubmit') {
        if (!hasRole(role, ['Dev', 'Tech Lead'])) {
          return reply.code(403).send({ ok: false, message: 'Only Dev or Tech Lead can resubmit rejected request' })
        }
        if (row.status !== 'Rejected') {
          return reply.code(400).send({ ok: false, message: 'Only rejected requests can be resubmitted' })
        }
        if (row.requested_by !== currentUserId && !hasRole(role, ['Tech Lead'])) {
          return reply.code(403).send({ ok: false, message: `Only requester (${row.requested_by}) or Tech Lead can resubmit` })
        }
        nextStatus = 'SA Review'
      } else if (action === 'dev_pullback_to_draft') {
        if (!hasRole(role, ['Dev', 'Tech Lead'])) {
          return reply.code(403).send({ ok: false, message: 'Only Dev or Tech Lead can pull back to draft' })
        }
        if (row.status !== 'SA Review') {
          return reply.code(400).send({ ok: false, message: 'Only SA Review requests can be pulled back to draft' })
        }
        if (row.requested_by !== currentUserId && !hasRole(role, ['Tech Lead'])) {
          return reply.code(403).send({ ok: false, message: `Only requester (${row.requested_by}) or Tech Lead can pull back` })
        }
        nextStatus = 'Draft'
      } else {
        return reply.code(400).send({ ok: false, message: 'Unsupported workflow action' })
      }

      updates.status = nextStatus
      await row.update(updates)

      const nextAssignedTo = action === 'tech_lead_approve'
        ? 'PM'
        : action === 'pm_approve'
          ? (row.requested_by || 'Dev')
          : action === 'dev_pullback_to_draft'
            ? (row.requested_by || 'Dev')
          : action === 'dev_deploy_submit'
            ? (row.sa_review_by || 'SA')
            : action === 'sa_recheck_submit'
              ? 'System'
              : action === 'dev_resubmit'
                ? (row.sa_review_by || 'SA')
                : (row.requested_by || null)

      await writeAudit(fastify, {
        requestId: row.id,
        action: 'updated',
        actor: currentUserId,
        fromStatus,
        toStatus: row.status,
        assignedTo: nextAssignedTo,
        actionStatus: `Workflow ${action}`,
        description: `Workflow action ${action} executed by ${currentUserId}; status moved to ${row.status}.`,
        changes: {
          workflowAction: action,
        },
      })

      const formLinks = buildFormLinks(fastify, request, row.id)
      let notifyFlowResult = null
      const recipient = await resolveNotifyRecipient(fastify, row, row.status)
      if (recipient?.email) {
        notifyFlowResult = await sendNotifyToFlow(fastify, {
          recipient: recipient.email,
          description: buildNotifyDescription({ row, fromStatus, toStatus: row.status }),
          url: resolveNotifyUrl(formLinks, row.status),
        })
      }

      return reply.send({
        ok: true,
        message: 'Workflow status updated',
        data: row,
        notification_flow: notifyFlowResult,
      })
    } catch (error) {
      return reply.code(400).send({ ok: false, message: error.message })
    }
  })
}
