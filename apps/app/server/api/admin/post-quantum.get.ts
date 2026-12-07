// Outbound handshakes on every call, so the page can confirm a proxy change on the spot.
export default defineEventHandler(async (event) => {
  await requireSuperAdminSession(event)
  return runPostQuantumChecks({ publicUrl: process.env.BETTER_AUTH_URL!, mail: getMailTransport() })
})
