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
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.display, "standalone");
  assert.deepEqual(manifest.icons.map(({src,sizes,type,purpose})=>({src,sizes,type,purpose})), [
    {src:"/brand/syncworks-metallic-s-app-192-v1.png",sizes:"192x192",type:"image/png",purpose:"any"},
    {src:"/brand/syncworks-metallic-s-app-512-v1.png",sizes:"512x512",type:"image/png",purpose:"any"},
    {src:"/brand/syncworks-metallic-s-maskable-192-v1.png",sizes:"192x192",type:"image/png",purpose:"maskable"},
    {src:"/brand/syncworks-metallic-s-maskable-512-v1.png",sizes:"512x512",type:"image/png",purpose:"maskable"}
  ]);
  assert.match(html, /rel="apple-touch-icon" sizes="180x180" href="\/brand\/syncworks-metallic-s-apple-touch-180-v1\.png"/);
  assert.match(html, /rel="icon" type="image\/png" sizes="32x32" href="\/brand\/syncworks-metallic-s-favicon-32-v1\.png"/);
  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
  const iconFiles=[...manifest.icons.map(({src,sizes})=>[src,Number(sizes.split("x")[0])]),["/brand/syncworks-metallic-s-apple-touch-180-v1.png",180],["/brand/syncworks-metallic-s-favicon-32-v1.png",32]];
  for(const [path,size] of iconFiles){
    const png=readFileSync(new URL("../public"+path,import.meta.url));
    assert.equal(png.readBigUInt64BE(0),0x89504e470d0a1a0an);
    assert.equal(png.readUInt32BE(16),size); assert.equal(png.readUInt32BE(20),size);
    assert.equal(png[24],8); assert.equal(png[25],2,"opaque RGB icon, no transparent corners");
  }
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

test("install control is explicit, one-use, and truthfully reports browser state", async()=>{
  const {createWebAppInstallController}=await import("../src/components/navigation/webAppInstall.mjs");
  const handlers=new Map(); const media={matches:false,addEventListener(name,fn){handlers.set('media-'+name,fn);}};
  const win={navigator:{standalone:false},matchMedia:()=>media,addEventListener(name,fn){handlers.set(name,fn);}};
  const controller=createWebAppInstallController(win);let prompts=0,prevented=0;
  assert.deepEqual(controller.state(),{installed:false,canPrompt:false});
  assert.equal(await controller.promptFromUserClick(),'guide');
  handlers.get('beforeinstallprompt')({prompt:async()=>{prompts++;},userChoice:Promise.resolve({outcome:'accepted'}),preventDefault(){prevented++;}});
  assert.equal(prevented,1);assert.equal(prompts,0);assert.deepEqual(controller.state(),{installed:false,canPrompt:true});
  assert.equal(await controller.promptFromUserClick(),'accepted');assert.equal(prompts,1);assert.deepEqual(controller.state(),{installed:false,canPrompt:false});
  assert.equal(await controller.promptFromUserClick(),'guide');assert.equal(prompts,1);
  handlers.get('appinstalled')();assert.deepEqual(controller.state(),{installed:true,canPrompt:false});
  assert.deepEqual(createWebAppInstallController({navigator:{standalone:true}}).state(),{installed:true,canPrompt:false});
  const nav=read("src/components/navigation/GlobalModeBar.jsx");
  const installStart=nav.indexOf('className="sw-global-menu-install"');
  const panelStart=nav.indexOf('className="sw-global-menu-panel"');
  assert.ok(installStart>nav.indexOf('className="sw-global-menu-tabs"'));
  assert.ok(installStart<nav.indexOf('Install SyncWorks')&&nav.indexOf('Install SyncWorks')<panelStart);
  assert.match(nav,/menuSection!=="private"&&<div className="sw-global-menu-install">/);
  assert.match(read('src/components/navigation/GlobalModeBarMotion.css'),/\.sw-global-menu-install\{flex:0 0 auto;/);
  assert.match(nav,/try\{await logout\(\);\}finally\{setOpen\(false\);navigate\("\/login",\{replace:true\}\);/);
  assert.match(nav,/disabled=\{signingOut\} onClick=\{signOutFromMenu\}/);
  assert.ok(nav.includes('href="/install.html"'));assert.ok(nav.includes('onClick={requestInstallFromMenu}'));
  const guide=read("public/install.html");assert.match(guide,/iPhone \(Safari\)/);assert.match(guide,/Android \(Chrome\)/);assert.match(guide,/Open as Web App/);assert.doesNotMatch(guide,/<script\b/i);
});

