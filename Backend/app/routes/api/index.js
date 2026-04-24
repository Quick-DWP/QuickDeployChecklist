
import deployRequestRoutes from './deploy-request.route.js'
import userRoutes from './user.route.js'
import authRoutes from './auth.route.js'
import approvalFeedbackRoutes from './approval-feedback.route.js'
import adminRoutes from './admin.route.js'

export default async function (fastify) {
  // You can add api-level permissions/middleware here in the future
  // fastify.addHook('onRequest', async (request, reply) => {
  //   // Check API access permissions, authentication, etc.
  // })


  fastify.get('/health', async () => {
    return {
      ok: true,
      service: 'QuickDeployChecklist API',
      timestamp: new Date().toISOString()
    }
  })

  await fastify.register(authRoutes, { prefix: '/auth' })
  await fastify.register(approvalFeedbackRoutes, { prefix: '/approval-feedback' })
  await fastify.register(async function protectedRoutes(protectedFastify) {
    protectedFastify.addHook('preHandler', protectedFastify.authenticate)

    await protectedFastify.register(deployRequestRoutes, { prefix: '/deploy-requests' })
    await protectedFastify.register(userRoutes, { prefix: '/users' })
    await protectedFastify.register(adminRoutes, { prefix: '/admin' })
  })

  // Future: Add other API routes here
  // await fastify.register(otherRoutes, { prefix: '/other' })
}
