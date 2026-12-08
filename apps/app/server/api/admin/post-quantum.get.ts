// Outbound handshakes on every call, so the page can confirm a proxy change on the spot.
export default defineEventHandler(async (event) => {
  await requireSuperAdminSession(event)
  // A cached report would show a handshake that did not happen.
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return runPostQuantumChecks({ publicUrl: process.env.BETTER_AUTH_URL!, mail: getMailTransport() })
})
