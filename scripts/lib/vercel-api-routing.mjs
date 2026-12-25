// Vercel-only guard. The private approval variable is an operator attestation,
// not evidence of database isolation. Set it only after separately verifying
// the preview backend and database; never set it on production or globally.
const liveHosts = new Set([
  'api.syncworksapp.com',
  'syncworksapp.com',
  'www.syncworksapp.com',
  'syncworks-backend-prod.onrender.com',
  'syncworks-api.onrender.com',
]);

function canonicalPreviewApi(value, variable) {
  // DNS-only HTTPS URL with a fixed API prefix; no credentials, aliases from
  // URL normalization, ports, query strings, fragments, or encoded paths.
  if (typeof value !== 'string' ||
      !/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?\/api\/v1\/?$/.test(value)) {
    throw new Error(variable + ' must be a canonical HTTPS DNS URL ending in /api/v1');
  }
  const parsed = new URL(value);
  const host = parsed.hostname;
  // The production domain and all its subdomains are intentionally excluded.
  if (liveHosts.has(host) || host.endsWith('.syncworksapp.com') ||
      host === 'localhost' || host.endsWith('.localhost') ||
      /(?:^|\.)(?:local|internal)$/.test(host)) {
    throw new Error(variable + ' cannot point to a known live or local host');
  }
  return parsed.origin + '/api/v1';
}

export function validateVercelApiRouting(env) {
  const mode = env.VERCEL_ENV;
  const target = env.VERCEL_TARGET_ENV;
  if (mode === 'production') {
    if ((target && target !== 'production') ||
        (env.VERCEL_GIT_COMMIT_REF && env.VERCEL_GIT_COMMIT_REF !== 'main')) {
      throw new Error('Contradictory Vercel production metadata');
    }
    // Existing true production builds retain their API configuration.
    return 'production';
  }
  if (mode !== 'preview' || target === 'production' || target === 'development') {
    throw new Error('Missing or contradictory Vercel preview metadata');
  }
  // Must be the actual highest-precedence runtime API variable, not a fallback.
  const requested = canonicalPreviewApi(env.VITE_API_BASE_URL, 'VITE_API_BASE_URL');
  const approved = canonicalPreviewApi(env.SYNCWORKS_VERIFIED_PREVIEW_API_URL, 'SYNCWORKS_VERIFIED_PREVIEW_API_URL');
  if (requested !== approved) {
    throw new Error('Preview API URL must match the independently verified preview API URL');
  }
  return 'preview';
}
