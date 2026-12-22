const { execFileSync } = require("child_process");
const fs = require("fs");
for (const f of ["db.mjs", "engine.mjs"]) {
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); console.log("OK", f); }
  catch (e) { console.log("SYNTAX ERR", f, e.stderr.toString().slice(0, 300)); }
}
const q = fs.readFileSync("lib/questions.ts", "utf8");
const cats = (q.match(/slug: "/g) || []).length;
const prompts = (q.match(/prompt: "/g) || []).length;
console.log("question slugs:", cats, "prompts:", prompts);
