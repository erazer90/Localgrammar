import assert from "node:assert/strict";
import { test } from "node:test";
import { unzipSync, strFromU8 } from "fflate";
import { buildExtension, root, verifyExtension } from "../../scripts/extension.js";

test("release tags must match the version in manifest.json", async () => {
  await assert.rejects(verifyExtension(root, "v0.0.0"), /does not match manifest version/u);
});

test("installable ZIP is reproducible and contains only the extension tree", async () => {
  const first = await buildExtension();
  const second = await buildExtension();
  const archive = unzipSync(first.archive);
  const manifest = JSON.parse(strFromU8(archive["LocalGrammarPro/manifest.json"]));
  assert.equal(first.digest, second.digest);
  assert.equal(first.filename, `LocalGrammarPro-${manifest.version}.zip`);
  assert.ok(archive["LocalGrammarPro/engine/vendor/lt_wasm_bg.wasm"]);
  assert.ok(archive["LocalGrammarPro/PRIVACY.md"]);
  assert.ok(archive["LocalGrammarPro/DISTRIBUTION.md"]);
  assert.ok(archive["LocalGrammarPro/LICENSES.md"]);
  for (const language of ["de", "en"]) {
    assert.ok(archive[`LocalGrammarPro/engine/vendor/packs/${language}.pack.gz`]);
  }
  assert.equal(Object.keys(archive).some(path => /\/(?:\.github|\.git|node_modules|scripts|tests)\//u.test(path)), false);
});

test("Firefox package uses a persistent MV2 background page and keeps the same files", async () => {
  const chrome = unzipSync((await buildExtension(root, "", "chrome")).archive);
  const firefox = await buildExtension(root, "", "firefox");
  const archive = unzipSync(firefox.archive);
  const manifest = JSON.parse(strFromU8(archive["manifest.json"]));
  assert.match(firefox.filename, /-firefox\.xpi$/u);
  assert.equal(manifest.manifest_version, 2);
  assert.deepEqual(manifest.background, { page: "background.html", persistent: true });
  assert.equal(manifest.permissions.includes("offscreen"), false);
  assert.ok(manifest.browser_specific_settings.gecko.id);
  assert.match(manifest.content_security_policy, /'wasm-unsafe-eval'/u);
  assert.equal(manifest.content_scripts.some(entry => "match_origin_as_fallback" in entry), false);
  assert.ok(archive["engine/vendor/lt_wasm_bg.wasm"]);
  assert.equal(Object.keys(archive).some(path => path.startsWith("engine/offscreen")), false);
  assert.equal(Object.keys(archive).length, Object.keys(chrome).length - 2);
});

test("managed policies override settings and lock list entries", async () => {
  const { runInNewContext } = await import("node:vm");
  const { readFile } = await import("node:fs/promises");
  const sandbox = { chrome: { runtime: { id: "x" } }, URL };
  sandbox.globalThis = sandbox;
  runInNewContext(await readFile(new URL("../../settings.js", import.meta.url), "utf8"), sandbox);
  const settings = sandbox.LGPSettings.applyPolicy({ enabled: true, showInline: true, styleHints: true,
    groupSuggestions: true, language: "en", personalDictionary: ["Foo"], ignoredRules: [], pausedSites: ["a.de"] },
  { language: "de", styleHints: false, pausedSites: ["intranet.example"], organizationDictionary: ["Caritasverband", "x y"],
    disablePersonalDictionary: true, engineIdleMinutes: 5 });
  assert.equal(settings.language, "de");
  assert.equal(settings.styleHints, false);
  assert.deepEqual([...settings.pausedSites], ["intranet.example", "a.de"]);
  assert.deepEqual([...settings.organizationDictionary], ["Caritasverband"]);
  assert.deepEqual([...settings.personalDictionary], []);
  assert.equal(settings.engineIdleMinutes, 5);
  assert.deepEqual([...settings.managed.locked].sort(), ["language", "personalDictionary", "styleHints"]);
});
