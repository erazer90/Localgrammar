import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { buildExtension, root, targets } from "./extension.js";

const { values } = parseArgs({ options: { tag: { type: "string", default: "" } } });
const dist = resolve(root, "dist");
await mkdir(dist, { recursive: true });
const sums = [];
for (const target of targets) {
  const { filename, archive, digest } = await buildExtension(root, values.tag, target);
  await writeFile(resolve(dist, filename), archive);
  sums.push(`${digest}  ${filename}`);
  console.log(`Built dist/${filename} (${archive.length} bytes, SHA-256 ${digest}).`);
}
await writeFile(resolve(dist, "SHA256SUMS"), sums.join("\n") + "\n");
