// Atualiza a lista de arquivos e a versão dentro do sw.js. Use --check para só conferir.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const walk = dir => readdirSync(join(root, dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
const files = ["index.html", "manifest.webmanifest", ...["css", "js", "icons"].flatMap(walk)].sort();
const list = files.map(f => `  ${JSON.stringify(f)}: "sha256-${createHash("sha256").update(readFileSync(join(root, f))).digest("base64")}"`).join(",\n");
const version = createHash("sha256").update(list).digest("hex").slice(0, 12);

const path = join(root, "sw.js"), now = readFileSync(path, "utf8");
const next = now.replace(/const FILES = \{[\s\S]*?\};/, () => `const FILES = {\n${list}\n};`).replace(/CACHE = PREFIX \+ .*;/, () => `CACHE = PREFIX + "${version}";`);

if (process.argv.includes("--check")) {
  if (next === now) console.log("sw.js em dia:", version);
  else { console.error("sw.js desatualizado: rode `node tools/versao.mjs`"); process.exitCode = 1; }
} else { writeFileSync(path, next); console.log(`Versão ${version}, ${files.length} arquivos`); }
