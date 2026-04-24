import { log } from '../../lib/utility.js'

const SYSTEM_MODULES = {
  'Power Apps': ['Inventory Portal', 'Leave Request', 'Expense Claim', 'Approval Center'],
  BC: ['Sales Order', 'Purchase Order', 'Item Ledger', 'Invoice Posting'],
  Integration: ['SAP Sync', 'CRM Sync', 'Payment Gateway', 'Warehouse Bridge'],
}

const DEPLOYMENT_DESCRIPTIONS = [
  'Improve validation rules and prevent invalid state transitions.',
  'Optimize query path for high-traffic operations and reduce response time.',
  'Patch production defect reported by business operations.',
  'Enhance error logging and add fallback handling for external dependency failures.',
  'Refactor service logic to simplify maintenance and future feature delivery.',
]

const ROLLBACK_PLANS = [
  'Rollback to previous stable package and restore application config snapshot.',
  'Revert deployment tag and execute rollback SQL script for schema changes.',
  'Disable feature flag, restore old endpoint routing, and monitor logs for 30 minutes.',
  'Restore previous container image and validate smoke test checklist.',
]

const CHANGE_IMPACT_CHOICES = ['Code', 'DB', 'Report', 'Integration']

const STATUS_FLOW = ['Draft', 'Pending', 'Approved', 'Rejected', 'Deployed', 'Completed']

const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min

const pickOne = (items) => items[randomInt(0, items.length - 1)]

const pickMany = (items, minCount, maxCount) => {
  const count = randomInt(minCount, Math.min(maxCount, items.length))
  const shuffled = [...items].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, count)
}

const weightedStatus = () => {
  const roll = Math.random()
  if (roll < 0.1) return 'Draft'
  if (roll < 0.35) return 'Pending'
  if (roll < 0.55) return 'Approved'
  if (roll < 0.7) return 'Rejected'
  if (roll < 0.88) return 'Deployed'
  return 'Completed'
}

const boolWithBias = (bias = 0.8) => Math.random() < bias

const buildSaResult = (devValue) => {
  if (devValue === false) {
    return true
  }
  return boolWithBias(0.88)
}

export default async function seedMockTransactions(db, options = {}) {
  if (!db?.DeployRequests || !db?.DeployRequestAudits || !db?.Users) {
    return
  }

  const count = Number(options.count) > 0 ? Number(options.count) : 24

  const users = await db.Users.findAll({ attributes: ['id', 'role'] })
  const devCandidates = users.filter((u) => u.role === 'Dev' || u.role === 'Tech Lead')
  const saCandidates = users.filter((u) => u.role === 'SA' || u.role === 'Tech Lead' || u.role === 'PM')
  const techLeads = users.filter((u) => u.role === 'Tech Lead')
  const pms = users.filter((u) => u.role === 'PM')

  if (devCandidates.length === 0 || saCandidates.length === 0 || techLeads.length === 0 || pms.length === 0) {
    throw new Error('seed_mock_transactions requires Dev/SA/Tech Lead/PM users in database')
  }

  const now = Date.now()
  const createdRows = []

  for (let i = 0; i < count; i += 1) {
    const status = weightedStatus()
    const system = pickOne(Object.keys(SYSTEM_MODULES))
    const requestedBy = pickOne(devCandidates)
    const saReviewer = pickOne(saCandidates)
    const techLead = pickOne(techLeads)
    const pm = pickOne(pms)
    const isDbChanged = boolWithBias(0.45)

    const requestedDate = new Date(now - randomInt(1, 45) * 24 * 60 * 60 * 1000 - randomInt(0, 8) * 60 * 60 * 1000)
    const saReviewDate = status === 'Draft' ? null : new Date(requestedDate.getTime() + randomInt(1, 6) * 60 * 60 * 1000)
    const leadReviewDate = ['Approved', 'Rejected', 'Deployed', 'Completed'].includes(status)
      ? new Date((saReviewDate || requestedDate).getTime() + randomInt(2, 10) * 60 * 60 * 1000)
      : null
    const pmReviewDate = ['Approved', 'Deployed', 'Completed'].includes(status)
      ? new Date((leadReviewDate || requestedDate).getTime() + randomInt(2, 12) * 60 * 60 * 1000)
      : null

    const oldDataCompatible = boolWithBias(0.9)
    const logicImpact = boolWithBias(0.65)
    const hasFallbackLogic = boolWithBias(0.85)
    const reportTestedOldData = boolWithBias(0.8)
    const testNewData = boolWithBias(0.9)
    const testOldData = boolWithBias(0.82)
    const regressionTested = boolWithBias(0.86)

    const includeSa = status !== 'Draft'

    const request = await db.DeployRequests.create({
      name: `${system} ${pickOne(SYSTEM_MODULES[system])} ${status} ${String(i + 1).padStart(2, '0')}`,
      system,
      module: pickOne(SYSTEM_MODULES[system]),
      environment: pickMany(['Dev', 'UAT', 'Prod'], 1, 2).join(','),
      version_no: `v1.${randomInt(0, 12)}.${randomInt(0, 30)}`,
      deployment_type: pickOne(['Hotfix', 'Minor', 'Major']),
      description: pickOne(DEPLOYMENT_DESCRIPTIONS),
      change_impact: pickMany(CHANGE_IMPACT_CHOICES, 1, 3),
      is_db_changed: isDbChanged,
      db_default_handled: isDbChanged ? boolWithBias(0.85) : null,
      old_data_compatible: oldDataCompatible,
      logic_impact: logicImpact,
      has_fallback_logic: hasFallbackLogic,
      report_tested_old_data: reportTestedOldData,
      test_new_data: testNewData,
      test_old_data: testOldData,
      regression_tested: regressionTested,
      sa_is_db_changed: includeSa ? buildSaResult(isDbChanged) : null,
      sa_old_data_compatible: includeSa ? buildSaResult(oldDataCompatible) : null,
      sa_logic_impact: includeSa ? buildSaResult(logicImpact) : null,
      sa_has_fallback_logic: includeSa ? buildSaResult(hasFallbackLogic) : null,
      sa_report_tested_old_data: includeSa ? buildSaResult(reportTestedOldData) : null,
      sa_test_new_data: includeSa ? buildSaResult(testNewData) : null,
      sa_test_old_data: includeSa ? buildSaResult(testOldData) : null,
      sa_regression_tested: includeSa ? buildSaResult(regressionTested) : null,
      risk_level: pickOne(['Low', 'Med', 'High']),
      rollback_plan: pickOne(ROLLBACK_PLANS),
      status,
      requested_by: requestedBy.id,
      requested_date: requestedDate,
      sa_review_by: includeSa ? saReviewer.id : null,
      sa_review_date: saReviewDate,
      lead_tech_approve_by: leadReviewDate ? techLead.id : null,
      lead_tech_approve_date: leadReviewDate,
      approved_by: pmReviewDate ? pm.id : null,
      approved_date: pmReviewDate,
    })

    createdRows.push(request)

    await db.DeployRequestAudits.create({
      request_id: request.id,
      action: 'created',
      actor: requestedBy.id,
      action_at: requestedDate,
      from_status: null,
      to_status: 'Draft',
      changes: { seeded: true },
    })

    if (includeSa) {
      await db.DeployRequestAudits.create({
        request_id: request.id,
        action: 'sa_checklist_submitted',
        actor: saReviewer.id,
        action_at: saReviewDate,
        from_status: 'Draft',
        to_status: 'Pending',
        changes: { seeded: true },
      })
    }

    const currentStatusIndex = STATUS_FLOW.indexOf(status)
    if (currentStatusIndex > STATUS_FLOW.indexOf('Pending')) {
      const fromStatus = status === 'Rejected' ? 'Pending' : 'Pending'
      await db.DeployRequestAudits.create({
        request_id: request.id,
        action: 'updated',
        actor: status === 'Rejected' ? techLead.id : pm.id,
        action_at: leadReviewDate || pmReviewDate || new Date(requestedDate.getTime() + 12 * 60 * 60 * 1000),
        from_status: fromStatus,
        to_status: status === 'Rejected' ? 'Rejected' : status === 'Approved' ? 'Approved' : 'Approved',
        changes: { seeded: true },
      })
    }

    if (status === 'Deployed' || status === 'Completed') {
      await db.DeployRequestAudits.create({
        request_id: request.id,
        action: 'updated',
        actor: requestedBy.id,
        action_at: new Date((pmReviewDate || requestedDate).getTime() + randomInt(6, 20) * 60 * 60 * 1000),
        from_status: 'Approved',
        to_status: status === 'Deployed' ? 'Deployed' : 'Completed',
        changes: { seeded: true },
      })
    }
  }

  await log(`seed_mock_transactions inserted ${createdRows.length} deploy request rows`, import.meta.url)
}
