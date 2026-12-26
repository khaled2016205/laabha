// Loads the LAABHA question bank (categories + questions) for Node scripts.
// Source of truth: lib/questions.ts (always committed). data/questions.json is an
// optional generated cache — regenerated here from the TS so it can never go stale.
const fs = require("fs");
const path = require("path");

function fromQuestionsTs() {
  const src = fs.readFileSync(path.join(__dirname, "..", "lib", "questions.ts"), "utf8");
  const start = src.indexOf("export const CATEGORIES");
  if (start < 0) return null;
  const arrStart = src.indexOf("[", src.indexOf("=", start));
  let depth = 0, end = -1;
  for (let i = arrStart; i < src.length; i++) {
    const ch = src[i];
    if (ch === "[") depth++;
    else if (ch === "]") { depth--; if (depth === 0) { end = i; break; } }
  }
  if (end < 0) return null;
  return new Function("return " + src.slice(arrStart, end + 1))();
}

function loadQuestions() {
  const data = fromQuestionsTs();
  if (data) return data;
  // fallback: generated cache
  const jsonFile = path.join(__dirname, "..", "data", "questions.json");
  return JSON.parse(fs.readFileSync(jsonFile, "utf8"));
}

module.exports = { loadQuestions };
