import { initDB } from '../index.js'
import seedEmployees from '../seeds/seed_employees.js'
import seedMockTransactions from '../seeds/seed_mock_transactions.js'

const parseCountArg = () => {
  const countFlag = process.argv.find((arg) => arg.startsWith('--count='))
  if (!countFlag) {
    return 28
  }

  const value = Number(countFlag.split('=')[1])
  if (!Number.isFinite(value) || value <= 0) {
    return 28
  }

  return Math.floor(value)
}

const main = async () => {
  const mockCount = parseCountArg()
  const db = await initDB()

  try {
    await db.DeployRequestAudits.destroy({
      where: {},
      truncate: true,
      cascade: true,
      restartIdentity: true,
    })

    await db.DeployRequests.destroy({
      where: {},
      truncate: true,
      cascade: true,
      restartIdentity: true,
    })

    await seedEmployees(db, { forceSync: true })
    await seedMockTransactions(db, { count: mockCount })

    console.log(`DB reset + reseed completed with ${mockCount} mock deploy requests.`)
  } finally {
    await db.sequelize.close()
  }
}

main().catch((err) => {
  console.error('Failed to reset/reseed DB:', err)
  process.exit(1)
})
