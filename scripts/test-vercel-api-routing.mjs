import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateVercelApiRouting as validate } from './lib/vercel-api-routing.mjs';

const safe = 'https://isolated-api.example.test/api/v1';
const preview = {
  VERCEL_ENV: 'preview',
  VERCEL_TARGET_ENV: 'preview',
  VERCEL_GIT_COMMIT_REF: 'coordinated-candidate',
  VITE_API_BASE_URL: safe,
  SYNCWORKS_VERIFIED_PREVIEW_API_URL: safe,
};
const blocked = (changes, reason) => assert.throws(() => validate({ ...preview, ...changes }), reason);

test('preview permits matching explicit test origin', () => assert.equal(validate(preview), 'preview'));
test('preview permits a single trailing slash', () => assert.equal(validate({ ...preview, VITE_API_BASE_URL: safe + '/' }), 'preview'));
test('custom preview target remains subject to guard', () => assert.equal(validate({ ...preview, VERCEL_TARGET_ENV: 'qa' }), 'preview'));
test('missing hosted metadata fails closed', () => blocked({ VERCEL_ENV: undefined }, /metadata/));
test('development and unknown hosted modes fail closed', () => {
  for (const VERCEL_ENV of ['development', 'staging', '']) blocked({ VERCEL_ENV }, /metadata/);
});
test('preview cannot claim production or development target', () => {
  for (const VERCEL_TARGET_ENV of ['production', 'development']) blocked({ VERCEL_TARGET_ENV }, /metadata/);
});
test('preserves true main production configuration', () => assert.equal(validate({
  VERCEL_ENV: 'production', VERCEL_TARGET_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main',
  VITE_API_BASE_URL: 'https://api.syncworksapp.com/api/v1',
}), 'production'));
test('production metadata cannot classify the candidate branch as production', () => blocked({ VERCEL_ENV: 'production', VERCEL_TARGET_ENV: 'production' }, /Contradictory/));
test('production metadata cannot contradict target', () => blocked({ VERCEL_ENV: 'production', VERCEL_TARGET_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'main' }, /Contradictory/));
test('Vite fallback alone is not an acceptable preview API', () => blocked({ VITE_API_BASE_URL: undefined, VITE_API_BASE: safe }, /VITE_API_BASE_URL/));
test('missing operator attestation blocks preview', () => blocked({ SYNCWORKS_VERIFIED_PREVIEW_API_URL: undefined }, /SYNCWORKS_VERIFIED_PREVIEW_API_URL/));
test('different APIs are blocked even if both look isolated', () => blocked({ SYNCWORKS_VERIFIED_PREVIEW_API_URL: 'https://other.example.test/api/v1' }, /match/));
test('all known production origins fail even with attestation', () => {
  for (const host of ['api.syncworksapp.com', 'syncworksapp.com', 'www.syncworksapp.com', 'other.syncworksapp.com', 'syncworks-backend-prod.onrender.com', 'syncworks-api.onrender.com']) {
    const url = 'https://' + host + '/api/v1';
    blocked({ VITE_API_BASE_URL: url, SYNCWORKS_VERIFIED_PREVIEW_API_URL: url }, /known live/);
    blocked({ SYNCWORKS_VERIFIED_PREVIEW_API_URL: url }, /known live/);
  }
});
test('noncanonical or local URLs are blocked', () => {
  for (const url of [
    'http://isolated-api.example.test/api/v1', 'https://127.0.0.1/api/v1',
    'https://[::1]/api/v1', 'https://localhost/api/v1', 'https://test.localhost/api/v1',
    'https://test.internal/api/v1', 'https://user:secret@isolated-api.example.test/api/v1',
    safe + '?key=secret', safe + '#secret', 'https://isolated-api.example.test:443/api/v1',
    'https://isolated-api.example.test./api/v1', ' https://isolated-api.example.test/api/v1',
    safe + '\n', 'https://isolated-api.example.test/api/%76%31',
    'https://isolated-api.example.test/api/v1/../v1', 'https://isolated-api.example.test/',
    'https://API.syncworksapp.com/api/v1', 'https://-bad.example.test/api/v1',
  ]) blocked({ VITE_API_BASE_URL: url }, /canonical|known live/);
});
test('Vercel build checks routing before normal build without modifying local build', () => {
  const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(config.buildCommand, 'node scripts/check-vercel-api-routing.mjs && npm run build');
  assert.equal(pkg.scripts.build, 'vite build');
  assert.match(pkg.scripts.prebuild, /scripts\/test-vercel-api-routing\.mjs/);
});
test('CLI exit status blocks builds without exposing supplied secret', () => {
  const script = fileURLToPath(new URL('./check-vercel-api-routing.mjs', import.meta.url));
  const run = (env) => spawnSync(process.execPath, [script], { env, encoding: 'utf8' });
  assert.equal(run(preview).status, 0);
  const failure = run({ ...preview, VITE_API_BASE_URL: safe + '?token=DO_NOT_LEAK_TEST_SECRET' });
  assert.equal(failure.status, 1);
  assert.match(failure.stderr, /blocked/);
  assert.doesNotMatch(failure.stderr + failure.stdout, /DO_NOT_LEAK_TEST_SECRET/);
  assert.equal(run({}).status, 1);
});

test("public discovery is static and indexable; app routes remain noindex and protected",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const landing=read("public/discover.html"),robots=read("public/robots.txt"), sitemap=read("public/sitemap.xml"),app=read("src/App.jsx"),shell=read("index.html");
 assert.match(landing,/<h1>Keep your business and personal life organized/);
 assert.match(landing,/rel="canonical" href="https:\/\/syncworksapp\.com\/discover"/);
 assert.doesNotMatch(landing,/noindex|<script|aggregateRating/);
 for(const link of ["/get-started","/register?role=business","/discover/property-management","/login"])assert.ok(landing.includes('href="'+link+'"'));
 assert.match(landing,/not a promise of available customers/);
 assert.equal(robots,"User-agent: *\nAllow: /\nSitemap: https://syncworksapp.com/sitemap.xml\n");
 assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]),["https://syncworksapp.com/discover",...["business","property-management","personal","finance","fitness","sports"].map(slug=>"https://syncworksapp.com/discover/"+slug)]);
 assert.match(shell,/name="robots" content="noindex, nofollow"/);
 assert.match(app,/path="\/" element=\{<ProtectedRoute>/);
 assert.equal(JSON.parse(read("public/manifest.webmanifest")).start_url,"/");
 assert.match(read("src/pages/Login.jsx"),/href="\/discover"/);
 const cfg=JSON.parse(read("vercel.json"));
 assert.deepEqual(cfg.rewrites[0],{source:"/discover",destination:"/discover.html"});
 for(const route of ["/","/customer","/customer/(.*)","/tenant/(.*)","/pm/(.*)","/platform/(.*)","/gamecast/(.*)","/login","/register","/sports/(.*)"]){
  assert.ok(cfg.headers.some(h=>h.source===route&&h.headers.some(x=>x.key==="X-Robots-Tag"&&x.value.includes("noindex"))),route);
 }
 assert.ok(!cfg.headers.some(h=>h.source==="/discover"||h.source==="/discover.html"));
});

test("public ecosystem pages are unique, truthful and crawlable with canonical internal links",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const home=read("public/discover.html"),cfg=JSON.parse(read("vercel.json"));
 const slugs=["business","property-management","personal","finance","fitness","sports"];
 const titles=new Set(),headings=new Set();
 for(const slug of slugs){
  const path="/discover/"+slug,html=read("public"+path+".html");
  assert.ok(home.includes('href="'+path+'"'));
  assert.ok(html.includes('rel="canonical" href="https://syncworksapp.com'+path+'"'));
  assert.ok(html.includes('href="/discover"'));
  assert.doesNotMatch(html,/noindex|<script|aggregateRating/);
  assert.match(html,/What is available and what still needs verification/);
  titles.add(html.match(/<title>(.*?)<\/title>/)[1]);headings.add(html.match(/<h1>(.*?)<\/h1>/)[1]);
  assert.ok(cfg.rewrites.some(r=>r.source===path&&r.destination===path+".html"));
 }
 assert.equal(titles.size,6);assert.equal(headings.size,6);
 assert.match(read("public/discover/finance.html"),/Plaid bank synchronization is deferred/);
 assert.match(read("public/discover/fitness.html"),/automatic movement detection/);
 assert.match(read("public/discover/sports.html"),/controlled pilot/);
});
