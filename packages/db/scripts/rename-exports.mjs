import { readFileSync, writeFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node rename-exports.mjs <file>");
  process.exit(1);
}

let content = readFileSync(file, "utf-8");

const tableDefs = [];
content = content.replace(/^export const (\w+)\s*=\s*(\w+Table)/gm, (_match, name, tableFn) => {
  tableDefs.push(name);
  return `const ${name} = ${tableFn}`;
});

const relationDefs = [];
content = content.replace(/^export const (\w+Relations)\s*=\s*relations/gm, (_match, name) => {
  relationDefs.push(name);
  return `const ${name} = relations`;
});

const exports = [];
for (const name of tableDefs) {
  exports.push(`${name} as T${name.charAt(0).toUpperCase() + name.slice(1)}`);
}
for (const name of relationDefs) {
  const pascal = name.replace(/^\w/, (c) => c.toUpperCase());
  exports.push(`${name} as ${pascal}`);
}

content += `\nexport {\n  ${exports.join(",\n  ")},\n};\n`;

writeFileSync(file, content);
