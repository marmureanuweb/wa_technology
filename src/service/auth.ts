'use strict'

const bearerAuth = require('@fastify/bearer-auth')

/**
 * Valid bearer tokens, read from the BEARER_TOKENS env var (comma-separated).
 * Kept out of the code so tokens can be rotated without a redeploy.
 */
function getBearerTokens(): Set<string> {
  const raw = process.env.BEARER_TOKENS || ''
  const tokens = raw
    .split(',')
    .map((token: string) => token.trim())
    .filter((token: string) => token.length > 0)
  return new Set(tokens)
}

/**
 * Registers @fastify/bearer-auth on the given (encapsulated) instance so that
 * EVERY route declared in that scope requires `Authorization: Bearer <token>`.
 * Register this inside the /api plugin so only /api/* is protected.
 */
async function registerApiAuth(instance: any): Promise<void> {
  const keys = getBearerTokens()

  if (keys.size === 0) {
    // Fail secure: with no configured tokens every request is rejected.
    instance.log.warn('No BEARER_TOKENS configured; all /api requests will be rejected with 401')
  }

  await instance.register(bearerAuth, {
    keys,
    errorResponse: (err: Error) => ({ error: 'Unauthorized', message: err.message }),
  })
}

module.exports = { registerApiAuth, getBearerTokens }
