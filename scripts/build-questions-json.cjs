// Extracts the CATEGORIES array from lib/questions.ts into data/questions.json
// so Node scripts (seed, tests) can consume it without a TS loader.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const src = fs.readFileSync(path.join(root, "lib", "questions.ts"), "utf8");
const start = src.indexOf("export const CATEGORIES");
const eq = src.indexOf("=", start);
const arrStart = src.indexOf("[", eq);
// find matching bracket
let depth = 0, end = -1;
for (let i = arrStart; i < src.length; i++) {
  const ch = src[i];
  if (ch === "[") depth++;
  else if (ch === "]") { depth--; if (depth === 0) { end = i; break; } }
}
if (end < 0) { console.error("could not locate CATEGORIES array"); process.exit(1); }
const arrText = src.slice(arrStart, end + 1);
const data = new Function("return " + arrText)();
fs.mkdirSync(path.join(root, "data"), { recursive: true });
fs.writeFileSync(path.join(root, "data", "questions.json"), JSON.stringify(data, null, 1), "utf8");
let ar = 0, en = 0;
for (const c of data) { ar += c.questions.ar.length; en += c.questions.en.length; }
console.log("categories:", data.length, "| ar:", ar, "| en:", en, "| total:", ar + en);
