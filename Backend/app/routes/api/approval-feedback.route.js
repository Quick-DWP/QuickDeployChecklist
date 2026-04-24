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

function parseAction(rawAction) {
  const action = String(rawAction || '').trim().toLowerCase()
  if (!action) {
    return ''
  }

  const compact = action.replace(/[^a-z]/g, '')
  if (
    action === 'approve'
    || action === 'approved'
    || action === 'accept'
    || action === 'accepted'
    || compact.startsWith('approve')
    || compact.startsWith('accept')
  ) {
    return 'approve'
  }

  if (
    action === 'reject'
    || action === 'rejected'
    || action === 'decline'
    || action === 'declined'
    || compact.startsWith('reject')
    || compact.startsWith('decline')
  ) {
    return 'reject'
  }

  return ''
}

function getCallbackAction(body) {
  const directCandidates = [
    body?.action,
    body?.approvalAction,
    body?.responseAction,
    body?.outcome,
    body?.approvalOutcome,
    body?.result,
    body?.response,
  ]

  for (const value of directCandidates) {
    const parsed = parseAction(value)
    if (parsed) {
      return parsed
    }
  }

  if (body?.response && typeof body.response === 'object') {
    const nestedCandidates = [
      body.response.action,
      body.response.outcome,
      body.response.result,
      body.response.value,
      body.response.name,
      body.response.label,
    ]

    for (const value of nestedCandidates) {
      const parsed = parseAction(value)
      if (parsed) {
        return parsed
      }
    }
  }

  return ''
}

function extractRequestIdFromText(text) {
  const raw = String(text || '')
  if (!raw) {
    return 0
  }

  const match = raw.match(/request\s*id\s*:\s*(\d+)/i)
  if (!match) {
    return 0
  }

  return Number(match[1])
}

function getCallbackRequestId(body) {
  const directCandidates = [
    body?.requestId,
    body?.request?.id,
    body?.deployRequestId,
    body?.data?.requestId,
  ]

  for (const value of directCandidates) {
    const id = Number(value)
    if (Number.isInteger(id) && id > 0) {
      return id
    }
  }

  const fromDetails = extractRequestIdFromText(body?.details)
  if (Number.isInteger(fromDetails) && fromDetails > 0) {
    return fromDetails
  }

  const fromTitle = extractRequestIdFromText(body?.title)
  if (Number.isInteger(fromTitle) && fromTitle > 0) {
    return fromTitle
  }

  return 0
}

function getPrimaryResponse(body) {
  if (Array.isArray(body?.responses) && body.responses.length > 0) {
    return body.responses[0]
  }
  return null
}

function getApproverEmailFromBody(body) {
  const primaryResponse = getPrimaryResponse(body)
  const candidates = [
    body?.approverEmail,
    body?.responder?.email,
    primaryResponse?.responder?.email,
    primaryResponse?.responder?.userPrincipalName,
  ]

  for (const value of candidates) {
    const email = String(value || '').trim()
    if (email) {
      return email
    }
  }

  return ''
}

function getCommentFromBody(body) {
  const primaryResponse = getPrimaryResponse(body)
  const candidates = [
    body?.comment,
    body?.comments,
    primaryResponse?.approverResponse,
  ]

  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim()
    }
  }

  return ''
}

function getDescriptionFromBody(body) {
  const candidates = [
    body?.description,
    body?.descriptions,
    body?.details,
  ]

  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim()
    }
  }

  return ''
}

function getActionAtFromBody(body) {
  const primaryResponse = getPrimaryResponse(body)
  return parseTimestamp(
    body?.completionDate
    || primaryResponse?.responseDate
    || body?.timestamp
    || body?.responseDate
  )
}

function getRequestedAtFromBody(body) {
  const primaryResponse = getPrimaryResponse(body)
  return parseTimestamp(body?.requestDate || primaryResponse?.requestDate)
}

function getCompletedAtFromBody(body) {
  const primaryResponse = getPrimaryResponse(body)
  return parseTimestamp(body?.completionDate || primaryResponse?.responseDate)
}

function detectKindFromBody(body) {
  const text = `${String(body?.title || '')}\n${String(body?.details || '')}`.toLowerCase()
  if (!text.trim()) {
    return ''
  }

  if (/\bpm\b\s*approval|approval\s*\-\s*pm|pm\s*review/.test(text)) {
    return 'pm'
  }

  if (/tech\s*lead\s*approval|lead\s*approval|tech\s*lead\s*review/.test(text)) {
    return 'tech-lead'
  }

  return ''
}

function resolveEffectiveKind(inputKind, body, currentStatus) {
  const fromPayload = detectKindFromBody(body)
  if (fromPayload) {
    return fromPayload
  }

  const status = String(currentStatus || '').trim()
  if (status === 'PM Review') {
    return 'pm'
  }
  if (status === 'Tech Lead Review') {
    return 'tech-lead'
  }

  return inputKind
}

function parseTimestamp(rawValue) {
  if (!rawValue) {
    return new Date()
  }

  const parsed = new Date(rawValue)
  if (Number.isNaN(parsed.getTime())) {
    return null
  }

  return parsed
}

function buildApprovalDescription({
  requestId,
  kind,
  action,
  fromStatus,
  toStatus,
  approverEmail,
  comment,
  responseSummary,
}) {
  const reviewerLabel = kind === 'tech-lead' ? 'Tech Lead' : 'PM'
  const actionLabel = action === 'approve' ? 'approved' : 'rejected'
  const context = `Request ${requestId} moved from ${fromStatus || 'N/A'} to ${toStatus || 'N/A'} via ${reviewerLabel} callback.`
  const actor = approverEmail ? ` Approver: ${approverEmail}.` : ''
  const commentPart = comment ? ` Comment: ${comment}` : ''
  const summaryPart = responseSummary ? ` Summary: ${responseSummary}` : ''

  return `${reviewerLabel} ${actionLabel} deployment request.${actor} ${context}${commentPart}${summaryPart}`.trim()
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

async function writeAudit(fastify, payload) {
  if (!fastify.db?.DeployRequestAudits) {
    return
  }

  const actionAt = payload.actionAt || new Date()
  const comment = typeof payload.comment === 'string' && payload.comment.trim()
    ? payload.comment.trim()
    : (typeof payload.changes?.approvalComment === 'string' && payload.changes.approvalComment.trim()
      ? payload.changes.approvalComment.trim()
      : null)
  const description = typeof payload.description === 'string' && payload.description.trim()
    ? payload.description.trim()
    : `Approval callback ${toActionLabel(payload.action)} processed for request ${payload.requestId}.`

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

async function findUserByEmail(fastify, approverEmail) {
  if (!fastify.db?.Users) {
    return null
  }

  const email = String(approverEmail || '').trim().toLowerCase()
  if (!email) {
    return null
  }

  return fastify.db.Users.findOne({
    where: {
      [Op.and]: [
        { email: { [Op.ne]: null } },
        fastify.db.sequelize.where(
          fastify.db.sequelize.fn('LOWER', fastify.db.sequelize.col('email')),
          email,
        ),
      ],
    },
    attributes: ['id', 'email', 'role'],
  })
}

async function findFirstUserByRoleWithEmail(fastify, role) {
  if (!fastify.db?.Users) {
    return null
  }

  const row = await fastify.db.Users.findOne({
    where: {
      role,
      email: {
        [Op.ne]: null,
      },
    },
    attributes: ['id', 'name', 'search_name', 'email', 'role'],
    order: [['id', 'ASC']],
  })

  if (!row) {
    return null
  }

  return {
    id: row.id,
    name: row.search_name || row.name || row.id,
    email: String(row.email || '').trim().toLowerCase(),
    role: row.role,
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
    email,
    role: row.role,
  }
}

function resolveAppBaseUrl(fastify) {
  const configured = String(fastify.config?.integrations?.app_form_base_url || '').trim()
  if (configured) {
    return configured.replace(/\/$/, '')
  }

  const port = Number(fastify.config?.app?.port) || 9001
  return `http://localhost:${port}`
}

function buildPmApprovalDetails(row, appBaseUrl) {
  const checklistUrl = `${appBaseUrl}/form?${new URLSearchParams({
    requestId: String(row.id),
    mode: 'sa-checklist',
  }).toString()}`

  const lines = [
    `Request ID: ${row.id}`,
    `Name: ${row.name || '-'}`,
    `Status: ${row.status || '-'}`,
    `System/Module: ${(row.system || '-')}/${(row.module || '-')}`,
    `Environment: ${row.environment || '-'}`,
    `Type: ${row.deployment_type || '-'}`,
    `Risk: ${row.risk_level || '-'}`,
    '',
    `Open SA Checklist: ${checklistUrl}`,
  ]

  return lines.join('\n')
}

function buildNotifyUrl(appBaseUrl, row, toStatus) {
  const mode = String(toStatus || '').trim() === 'SA Recheck' ? 'sa-checklist' : 'history'
  return `${appBaseUrl}/form?${new URLSearchParams({
    requestId: String(row.id),
    mode,
  }).toString()}`
}

function buildNotifyDescription(row, fromStatus, toStatus) {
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
  if (status === 'PM Review') {
    return findFirstUserByRoleWithEmail(fastify, 'PM')
  }
  if (status === 'Dev Deploy' || status === 'Rejected' || status === 'Completed' || status === 'Draft') {
    return findUserByIdWithEmail(fastify, row.requested_by)
  }
  if (status === 'SA Recheck' || status === 'SA Review') {
    return findUserByIdWithEmail(fastify, row.sa_review_by)
  }
  if (status === 'Tech Lead Review') {
    return findFirstUserByRoleWithEmail(fastify, 'Tech Lead')
  }
  return null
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
    fastify.log?.warn?.({ err: error }, 'Failed to send workflow notify webhook')
    return {
      sent: false,
      reason: error?.name === 'AbortError' ? 'timeout' : (error?.message || 'request_failed'),
    }
  } finally {
    clearTimeout(timeout)
  }
}

async function sendApprovalRequestToFlow(fastify, payload) {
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
    fastify.log?.warn?.({ err: error }, 'Failed to send follow-up PM approval request')
    return {
      sent: false,
      reason: error?.name === 'AbortError' ? 'timeout' : (error?.message || 'request_failed'),
    }
  } finally {
    clearTimeout(timeout)
  }
}

async function handleApprovalFeedback(fastify, reply, kind, body) {
  if (!fastify.db?.DeployRequests) {
    return reply.code(500).send({ ok: false, message: 'DeployRequests model is unavailable' })
  }

  const requestId = getCallbackRequestId(body)
  const action = getCallbackAction(body)
  const approverEmail = getApproverEmailFromBody(body)
  const comment = getCommentFromBody(body)
  const description = getDescriptionFromBody(body)
  const responseSummary = typeof body?.responseSummary === 'string' ? body.responseSummary.trim() : ''
  const actionAt = getActionAtFromBody(body)
  const requestedAt = getRequestedAtFromBody(body)
  const completedAt = getCompletedAtFromBody(body)
  const primaryResponse = getPrimaryResponse(body)
  const responderName = String(primaryResponse?.responder?.displayName || '').trim()
  const automationName = String(body?.name || '').trim()
  const approvalTitle = String(body?.title || '').trim()

  if (!Number.isInteger(requestId) || requestId <= 0) {
    return reply.code(400).send({ ok: false, message: 'requestId is required (direct field or Request ID in details/title)' })
  }

  if (!action) {
    return reply.code(400).send({
      ok: false,
      message: 'action must resolve to approve or reject from action/approvalAction/response/outcome/result payload fields',
    })
  }

  if (!approverEmail) {
    return reply.code(400).send({ ok: false, message: 'approverEmail is required' })
  }

  if (!actionAt) {
    return reply.code(400).send({ ok: false, message: 'timestamp is invalid; expected ISO datetime' })
  }

  try {
    const rawSkipRoleValidation = fastify.config?.integrations?.approval_callback_skip_role_validation
    const skipRoleValidation = rawSkipRoleValidation === undefined
      ? false
      : String(rawSkipRoleValidation).trim().toLowerCase() === 'true'
    const rawSkipStatusValidation = fastify.config?.integrations?.approval_callback_skip_status_validation
    const skipStatusValidation = rawSkipStatusValidation === undefined
      ? false
      : String(rawSkipStatusValidation).trim().toLowerCase() === 'true'

    const row = await fastify.db.DeployRequests.findByPk(requestId)
    if (!row) {
      return reply.code(404).send({ ok: false, message: 'Deploy request not found' })
    }

    const actor = await findUserByEmail(fastify, approverEmail)
    if (!actor) {
      return reply.code(400).send({ ok: false, message: 'approverEmail is not mapped to an internal user' })
    }

    const effectiveKind = resolveEffectiveKind(kind, body, row.status)
    const fromStatus = row.status
    let toStatus = ''
    const updates = {}
    let workflowAction = ''
    let followUpPmDispatch = null

    if (effectiveKind === 'tech-lead') {
      if (!skipStatusValidation && row.status !== 'Tech Lead Review') {
        return reply.code(400).send({ ok: false, message: 'Request is not in Tech Lead Review status' })
      }

      if (!skipRoleValidation && !hasRole(actor.role, ['Tech Lead'])) {
        return reply.code(403).send({ ok: false, message: `Mapped user ${actor.id} is not Tech Lead` })
      }

      if (action === 'approve') {
        toStatus = 'PM Review'
        workflowAction = 'tech_lead_approve'
      } else {
        toStatus = 'Rejected'
        workflowAction = 'tech_lead_reject'
      }

      updates.lead_tech_approve_by = actor.id
      updates.lead_tech_approve_date = actionAt
    } else if (effectiveKind === 'pm') {
      if (!skipStatusValidation && row.status !== 'PM Review') {
        return reply.code(400).send({ ok: false, message: 'Request is not in PM Review status' })
      }

      if (!skipStatusValidation && (!row.lead_tech_approve_by || !row.lead_tech_approve_date)) {
        return reply.code(400).send({
          ok: false,
          message: 'PM feedback requires prior Tech Lead approval metadata',
        })
      }

      if (!skipRoleValidation && !hasRole(actor.role, ['PM'])) {
        return reply.code(403).send({ ok: false, message: `Mapped user ${actor.id} is not PM` })
      }

      if (action === 'approve') {
        toStatus = 'Dev Deploy'
        workflowAction = 'pm_approve'
      } else {
        toStatus = 'Rejected'
        workflowAction = 'pm_reject'
      }

      updates.approved_by = actor.id
      updates.approved_date = actionAt
    } else {
      return reply.code(400).send({ ok: false, message: 'Unsupported approval kind' })
    }

    updates.status = toStatus
    await row.update(updates)

    let notifyFlowResult = null
    const appBaseUrl = resolveAppBaseUrl(fastify)
    const notifyRecipient = await resolveNotifyRecipient(fastify, row, row.status)
    if (notifyRecipient?.email) {
      notifyFlowResult = await sendNotifyToFlow(fastify, {
        recipient: notifyRecipient.email,
        description: buildNotifyDescription(row, fromStatus, row.status),
        url: buildNotifyUrl(appBaseUrl, row, row.status),
      })
    }

    const shouldDispatchPmApproval =
      effectiveKind === 'tech-lead'
      && action === 'approve'
      && fromStatus === 'Tech Lead Review'
      && row.status === 'PM Review'

    if (shouldDispatchPmApproval) {
      const pmUser = await findFirstUserByRoleWithEmail(fastify, 'PM')
      const pmEmail = String(
        pmUser?.email
        || fastify.config?.integrations?.approval_test_assigned_to
        || ''
      ).trim().toLowerCase()

      if (pmEmail) {
        const appBaseUrl = resolveAppBaseUrl(fastify)
        const pmTitle = `[${row.environment || 'Env'}] ${row.name || `Deploy Request #${row.id}`} - PM Approval`
        const pmDetails = buildPmApprovalDetails(row, appBaseUrl)

        followUpPmDispatch = await sendApprovalRequestToFlow(fastify, {
          title: pmTitle,
          assigned_to: pmEmail,
          details: pmDetails,
        })
      } else {
        followUpPmDispatch = {
          sent: false,
          reason: 'pm_email_not_found',
        }
      }
    }

    const approvalDescription = description || buildApprovalDescription({
      requestId: row.id,
      kind: effectiveKind,
      action,
      fromStatus,
      toStatus: row.status,
      approverEmail,
      comment,
      responseSummary,
    })

    await writeAudit(fastify, {
      requestId: row.id,
      action: 'updated',
      actor: actor.id,
      actionAt,
      requestedAt: requestedAt || actionAt,
      completedAt: completedAt || actionAt,
      fromStatus,
      toStatus: row.status,
      assignedTo: action === 'approve'
        ? (effectiveKind === 'tech-lead' ? 'PM' : (row.requested_by || 'Dev'))
        : (row.requested_by || 'Dev'),
      actionStatus: `${effectiveKind === 'tech-lead' ? 'Tech Lead' : 'PM'} ${action === 'approve' ? 'Approve' : 'Reject'}`,
      comment,
      description: approvalDescription,
      changes: {
        workflowAction,
        callbackKind: kind,
        effectiveKind,
        notificationFlow: notifyFlowResult,
        approvalAction: action,
        approvalComment: comment || null,
        approvalDescription,
        approvalResponseSummary: responseSummary || null,
        approvalResponderName: responderName || null,
        approvalEmail: approverEmail,
        approvalAutomationName: automationName || null,
        approvalTitle: approvalTitle || null,
        approvalRequestDate: requestedAt ? requestedAt.toISOString() : null,
        approvalCompletionDate: completedAt ? completedAt.toISOString() : null,
        approvalSource: 'approval_feedback_api',
        pmApprovalRequestDispatched: followUpPmDispatch,
        roleValidationSkipped: skipRoleValidation,
        statusValidationSkipped: skipStatusValidation,
      },
    })

    return reply.send({
      ok: true,
      message: 'Approval feedback processed',
      data: {
        requestId: row.id,
        fromStatus,
        toStatus: row.status,
        actorUserId: actor.id,
        action,
        kind: effectiveKind,
        notification_flow: notifyFlowResult,
      },
    })
  } catch (error) {
    return reply.code(400).send({ ok: false, message: error.message })
  }
}

export default async function approvalFeedbackRoutes(fastify) {
  fastify.post('/tech-lead', async (request, reply) => {
    const expectedSecret = String(fastify.config?.integrations?.approval_callback_secret || '').trim()
    if (expectedSecret) {
      const providedSecret = String(request.headers['x-approval-secret'] || '').trim()
      if (!providedSecret || providedSecret !== expectedSecret) {
        return reply.code(401).send({ ok: false, message: 'Unauthorized approval callback' })
      }
    }

    return handleApprovalFeedback(fastify, reply, 'tech-lead', request.body || {})
  })

  fastify.post('/pm', async (request, reply) => {
    const expectedSecret = String(fastify.config?.integrations?.approval_callback_secret || '').trim()
    if (expectedSecret) {
      const providedSecret = String(request.headers['x-approval-secret'] || '').trim()
      if (!providedSecret || providedSecret !== expectedSecret) {
        return reply.code(401).send({ ok: false, message: 'Unauthorized approval callback' })
      }
    }

    return handleApprovalFeedback(fastify, reply, 'pm', request.body || {})
  })
}
