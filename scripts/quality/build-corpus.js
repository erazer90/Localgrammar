import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildCorpus } from "./corpus-markup.js";

const [source = "tests/fixtures/de-office-v2.source.js"] = process.argv.slice(2);
const { default: entries } = await import(pathToFileURL(resolve(source)).href);
const rows = buildCorpus(entries);
const target = source.replace(/\.source\.js$/u, ".json");
await writeFile(target, JSON.stringify(rows, null, 2) + "\n");
console.log(`${target}: ${rows.length} texts, ${rows.filter(row => !row.edits.length).length} without errors, ${rows.reduce((sum, row) => sum + row.edits.length, 0)} references`);
