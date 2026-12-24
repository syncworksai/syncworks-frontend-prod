import { validateVercelApiRouting } from './lib/vercel-api-routing.mjs';

try {
  const mode = validateVercelApiRouting(process.env);
  console.log('Vercel API routing configuration passed (' + mode + ').');
} catch (error) {
  // Errors from the validator contain variable names and rules only.
  console.error('Vercel API routing configuration blocked: ' + error.message);
  process.exitCode = 1;
}
