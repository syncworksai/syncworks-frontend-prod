import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { runInNewContext } from "node:vm";
import test from "node:test";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const html = read("index.html");
const startup = read("src/components/SyncStartupScreen.jsx");
const startupCss = read("src/components/SyncStartupScreen.css");
const authRoute = read("src/components/ProtectedRoute.jsx");
const login = read("src/pages/Login.jsx");
const app = read("src/App.jsx");
const crash = read("src/components/AppCrashBoundary.jsx");
const routeCss = read("src/index.css").split("/* Compact route loading:")[1];
const manifest = JSON.parse(read("public/manifest.webmanifest"));
const mark = "/brands/syncworks-metallic-s-desktop.webp";

test("boot, route, auth, login and recovery use the approved black and champagne startup identity", () => {
  const exactLogo = readFileSync(new URL("../public" + mark, import.meta.url));
  assert.equal(createHash("sha256").update(exactLogo).digest("hex"), "f976b96c186acd9db91519ed50adbed10cd0a2d691283a38ec0d9a5e331eb1e3");
  for (const surface of [html, startup, authRoute, app, crash]) assert.ok(surface.includes(mark));
  const criticalStyles = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  for (const styles of [criticalStyles, startupCss, routeCss]) {
    assert.match(styles, /background:\s*#000/);
    assert.match(styles, /#e1c28f/);
    assert.match(styles, /prefers-reduced-motion:\s*reduce/);
    assert.doesNotMatch(styles, /#(?:22d3ee|06172f|020617|16203e|0cf5ed|009cfb|b16aff)\b/i);
  }
  assert.match(html, /theme-color" content="#000000"/);
  assert.equal(manifest.theme_color, "#000000");
  assert.equal(manifest.background_color, "#000000");
  assert.equal(manifest.icons[0].src, "/brand/syncworks-app-icon.svg");
  assert.match(startupCss, /focus-visible/);
  assert.match(criticalStyles, /#sw-emergency-reset:focus-visible/);
  assert.match(html, /<div id="root"><\/div>\s*<div id="sw-boot-screen"/);
  assert.match(criticalStyles, /#root:not\(:empty\) \+ #sw-boot-screen\s*\{\s*display: none/);
  for (const screen of [startup, html]) {
    assert.match(screen, /role="progressbar"/);
    assert.match(screen, /role="status" aria-live="polite"/);
    assert.doesNotMatch(screen, /aria-valuenow/);
  }
  assert.match(login, /if \(!backgroundOnly && booting && hasStoredToken\) return <SyncStartupScreen/);
  assert.match(authRoute, /window\.setTimeout\(\(\) => setSlowStartup\(true\), 8000\)/);
  assert.match(authRoute, /await retryAuthentication\(\)/);
  assert.match(authRoute, /if \(hasStoredToken && isAuthenticationUnavailable\)/);
  assert.match(authRoute, /hasStoredToken && authStatus !== "anonymous"/);
  assert.match(startup, /onClick=\{onRetry\} disabled=\{retrying\}/);
  assert.match(crash, /onClick=\{\(\) => this\.resetShell\(\)\}/);
  assert.match(crash, /window\.location\.replace\(\x60\/login\?recover=/);
});

function bootFixture({ mounted = false, cached = true } = {}) {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const root = { childNodes: mounted ? [{}] : [], innerHTML: mounted ? "React mounted" : "" };
  const diagnostic = { textContent: "" };
  const button = {};
  const handlers = {};
  let timer;
  let delay;
  const operations = [];
  const caches = { keys: async () => ["synthetic-shell-cache"], delete: async key => operations.push("cache:" + key) };
  const navigator = cached ? { serviceWorker: { getRegistrations: async () => [{ unregister: async () => operations.push("unregister") }] } } : {};
  const window = {
    addEventListener: (name, handler) => handlers[name] = handler,
    setTimeout: (fn, ms) => { timer = fn; delay = ms; },
    location: { replace: target => operations.push("replace:" + target) },
    ...(cached ? { caches } : {})
  };
  const document = { getElementById: id => ({ root, "sw-boot-diagnostic": diagnostic, "sw-emergency-reset": button }[id] ?? null) };
  runInNewContext(script, { window, document, navigator, caches, Promise, Date });
  return { root, diagnostic, button, handlers, operations, delay, fire: () => timer() };
}

test("boot timeout leaves an already mounted app untouched and performs no cleanup automatically", () => {
  const fixture = bootFixture({ mounted: true });
  assert.equal(fixture.delay, 5000);
  fixture.fire();
  assert.equal(fixture.root.innerHTML, "React mounted");
  assert.equal(fixture.button.onclick, undefined);
  assert.deepEqual(fixture.operations, []);
});

test("boot timeout exposes a safe recovery message; reset remains explicitly user-triggered", async () => {
  const fixture = bootFixture();
  const unsafeDiagnostic = '<img src=x onerror=alert(1)>';
  fixture.handlers.error({ message: unsafeDiagnostic });
  fixture.fire();
  assert.match(fixture.root.innerHTML, /The app did not finish loading/);
  assert.ok(!fixture.root.innerHTML.includes(unsafeDiagnostic));
  assert.equal(fixture.diagnostic.textContent, unsafeDiagnostic);
  assert.equal(typeof fixture.button.onclick, "function");
  assert.deepEqual(fixture.operations, []);
  fixture.button.onclick();
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(fixture.operations.includes("unregister"));
  assert.ok(fixture.operations.includes("cache:synthetic-shell-cache"));
  assert.match(fixture.operations.at(-1), /^replace:\/login\?recover=\d+$/);
});

test("boot recovery can reopen login even where service workers and caches are unavailable", async () => {
  const fixture = bootFixture({ cached: false });
  fixture.fire();
  assert.equal(fixture.diagnostic.textContent, "No React screen mounted.");
  fixture.button.onclick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(fixture.operations.length, 1);
  assert.match(fixture.operations[0], /^replace:\/login\?recover=\d+$/);
});
