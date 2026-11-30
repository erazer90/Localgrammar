import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs, promisify } from "node:util";
import { median, percentile } from "./timing.js";
import { parseM2 } from "./falko-merlin.js";
import { reviewFindings } from "./review.js";
import { score } from "./scoring.js";

const { values } = parseArgs({ options: {
  corpus: { type: "string", default: "tests/fixtures/de-quality.json" },
  engine: { type: "string", default: "." },
  languagetool: { type: "string" },
  sample: { type: "string" },
  output: { type: "string" },
  review: { type: "string" },
  "review-output": { type: "string" }
} });
const source = await readFile(values.corpus, "utf8");
const hash = value => createHash("sha256").update(value).digest("hex");
const engineRoot = resolve(values.engine);
const corpus = values.corpus.endsWith(".m2") ? parseM2(source) : JSON.parse(source);
const sample = values.sample ? Number(values.sample) : corpus.length;
if (!Number.isSafeInteger(sample) || sample < 1) throw new Error("sample must be a positive integer");
const rows = sample < corpus.length ? corpus.map(row => ({ row, sort: hash(row.id) }))
  .sort((a, b) => a.sort.localeCompare(b.sort)).slice(0, sample).map(item => item.row) : corpus;
if (!rows.length || rows.some(row => !row.id || typeof row.text !== "string" || !Array.isArray(row.edits))
    || new Set(rows.map(row => row.id)).size !== rows.length) {
  throw new Error("Expected texts with unique IDs, text and edits");
}

async function localGrammar() {
  const { checkWithWasm } = await import(pathToFileURL(join(engineRoot, "engine/lingotweaker.js")).href);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async input => {
    const url = new URL(input);
    if (url.protocol !== "file:") throw new Error("Benchmark engine must run offline");
    return new Response(await readFile(url), {
      headers: { "Content-Type": url.pathname.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" }
    });
  };
  try {
    const output = [];
    const startUp = performance.now();
    await checkWithWasm("Der Test läuft lokal.", "de", "", [], [], false);
    const coldMs = performance.now() - startUp;
    const timings = [];
    for (const row of rows) {
      const start = performance.now();
      const result = await checkWithWasm(row.text, "de", "", [], [], false);
      timings.push(performance.now() - start);
      output.push(result.issues);
    }
    return { output, timing: { coldMs, p50Ms: median(timings), p95Ms: percentile(timings, 0.95) } };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function languageTool(jar) {
  const directory = await mkdtemp(join(tmpdir(), "lgp-quality-"));
  try {
    const path = join(directory, "corpus.txt");
    const paragraphs = rows.map(row => row.text);
    const multiline = paragraphs.some(paragraph => /[\r\n]/u.test(paragraph));
    const separator = multiline ? "\n\n" : "\n";
    await writeFile(path, paragraphs.join(separator) + separator);
    const { stdout } = await promisify(execFile)("java", [
      "-Xmx1g", "-jar", resolve(jar), "-c", "UTF-8", "-l", "de-DE", ...(multiline ? [] : ["-b"]), "--json", path
    ], { maxBuffer: 64 * 1024 * 1024 });
    const { matches, software } = JSON.parse(stdout);
    let row = 0;
    let offset = 0;
    const output = rows.map(() => []);
    for (const match of matches.sort((a, b) => a.offset - b.offset)) {
      while (row + 1 < paragraphs.length && match.offset >= offset + paragraphs[row].length + separator.length) {
        offset += paragraphs[row++].length + separator.length;
      }
      const start = match.offset - offset;
      const end = start + match.length;
      if (start < 0 || end > paragraphs[row].length || ["style", "typographical"].includes(match.rule.issueType)) continue;
      output[row].push({ start, end, ruleId: match.rule.id, message: match.message,
        suggestions: match.replacements.map(replacement => replacement.value) });
    }
    return { version: software.version, output };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

const manifest = JSON.parse(await readFile(join(engineRoot, "manifest.json"), "utf8"));
const engines = (await readdir(join(engineRoot, "engine"), { recursive: true }))
  .filter(file => /(?:\.js|\.wasm|de\.pack\.gz)$/u.test(file)).sort();
const revision = hash((await Promise.all(engines.map(async file =>
  [file, hash(await readFile(join(engineRoot, "engine", file)))]))).flat().join("\n"));
const result = { corpus: values.corpus, corpusSha256: hash(source), sample: rows.length,
  selectionSha256: hash(JSON.stringify(rows.map(row => row.id))) };
const review = { version: 1, corpusSha256: result.corpusSha256, selectionSha256: result.selectionSha256, engines: {} };
const decisions = values.review ? JSON.parse(await readFile(values.review, "utf8")) : null;
if (values.review && (decisions?.version !== review.version || decisions.corpusSha256 !== review.corpusSha256
    || decisions.selectionSha256 !== review.selectionSha256 || !decisions.engines || Array.isArray(decisions.engines)
    || typeof decisions.engines !== "object"
    || Object.entries(decisions.engines).some(([engine, findings]) => !Array.isArray(findings)
      || (engine !== "localGrammar" && !(engine === "languageTool" && values.languagetool))))) {
  throw new Error("Review does not match this corpus, selection or engine set. Export a fresh review.");
}

function record(engine, { output, ...details }) {
  const candidates = values.review || values["review-output"] ? [] : undefined;
  const metrics = score(rows, output, candidates);
  result[engine] = { ...details, metrics };
  if (candidates) {
    const reviewed = reviewFindings(candidates, metrics.words, decisions?.engines[engine]);
    review.engines[engine] = reviewed.findings;
    result[engine].review = reviewed.metrics;
  }
}

record("localGrammar", { version: manifest.version, engineSha256: revision, ...await localGrammar() });
if (values.languagetool) record("languageTool", await languageTool(values.languagetool));
if (values["review-output"]) await writeFile(values["review-output"], JSON.stringify(review, null, 2) + "\n");
const serialized = JSON.stringify(result, null, 2) + "\n";
if (values.output) await writeFile(values.output, serialized);
else process.stdout.write(serialized);
