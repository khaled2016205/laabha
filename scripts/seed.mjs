// Seeds categories + questions into the LAABHA database (idempotent).
// Usage: node scripts/seed.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { db, now } from "../db.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// lib/questions.ts is in git; data/questions.json is generated and may be absent on a fresh clone/deploy.
const { loadQuestions } = createRequire(import.meta.url)("./questions-data.cjs");
const data = loadQuestions();
const POINTS = { 1: 100, 2: 200, 3: 300 };

let cats = 0, qs = 0;
const upsertCat = db.prepare(`INSERT INTO categories (slug, name_ar, name_en, icon, active, sort_order)
  VALUES (?,?,?,?,1,?) ON CONFLICT(slug) DO UPDATE SET name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, sort_order=excluded.sort_order`);
const upsertQ = db.prepare(`INSERT INTO questions (category_id, slug, locale, prompt, options, answer, explanation, difficulty, points, img, active)
  VALUES (?,?,?,?,?,?,?,?,?,?,1)
  ON CONFLICT(category_id, slug, locale) DO UPDATE SET prompt=excluded.prompt, options=excluded.options, answer=excluded.answer,
    explanation=excluded.explanation, difficulty=excluded.difficulty, points=excluded.points, img=excluded.img, active=1`);

db.exec("BEGIN");
data.forEach((cat, i) => {
  upsertCat.run(cat.slug, cat.ar, cat.en, cat.icon, i);
  cats++;
  const row = db.prepare("SELECT id FROM categories WHERE slug = ?").get(cat.slug);
  for (const locale of ["ar", "en"]) {
    for (const q of cat.questions[locale]) {
      if (!q || !q.prompt || !Array.isArray(q.options) || q.options.length !== 4) {
        console.warn("SKIP invalid question", cat.slug, locale, q && q.slug); continue;
      }
      if (q.answer < 0 || q.answer > 3) { console.warn("SKIP bad answer", cat.slug, locale, q.slug); continue; }
      upsertQ.run(row.id, q.slug, locale, q.prompt, JSON.stringify(q.options), q.answer, q.explanation || "", q.difficulty, POINTS[q.difficulty] || 100, q.img || "");
      qs++;
    }
  }
});
db.exec("COMMIT");
console.log(`seed done: ${cats} categories, ${qs} questions (${now()})`);
const per = db.prepare("SELECT c.slug, q.locale, COUNT(*) n FROM questions q JOIN categories c ON c.id=q.category_id GROUP BY c.slug, q.locale ORDER BY c.slug, q.locale").all();
console.log(per.map((r) => `${r.slug}/${r.locale}=${r.n}`).join(" "));
