// Prints the scores of the last `npm run lighthouse` as a Markdown table, with what lowered each score below its
// budget. In GitHub Actions the table goes to the job summary too.
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const { assertions } = createRequire(import.meta.url)("./lighthouserc.cjs").ci.assert;
const budgets = Object.entries(assertions).map(([key, [, { minScore }]]) => [key.replace("categories:", ""), minScore]);
const percent = (score) => (score === null ? "no score" : Math.round(score * 100));
// As in Lighthouse CI: the median of the runs. A run without a score counts as the lowest.
const median = (scores) => scores.toSorted((a, b) => (a ?? -1) - (b ?? -1))[Math.floor(scores.length / 2)];

const DIR = ".lighthouseci";
const runs = new Map();
for (const file of existsSync(DIR) ? readdirSync(DIR) : []) {
  if (!/^lhr-.*\.json$/.test(file)) continue;
  const report = JSON.parse(readFileSync(join(DIR, file), "utf8"));
  const page = new URL(report.requestedUrl).pathname;
  runs.set(page, [...(runs.get(page) ?? []), report]);
}

const problems = [];
const rows = [...runs].map(([page, reports]) => {
  const cells = budgets.map(([category, budget]) => {
    const score = median(reports.map((report) => report.categories[category].score));
    if (score !== null && score >= budget) return percent(score);
    const audits = new Map();
    for (const report of reports) {
      for (const { id, weight } of report.categories[category].auditRefs) {
        const audit = report.audits[id];
        if (weight > 0 && audit.score !== null && audit.score < 0.9) audits.set(id, audit);
      }
    }
    const causes = [...audits.values()].map(({ title, displayValue }) => title + (displayValue ? ` (${displayValue})` : ""));
    problems.push(`- \`${page}\` ${category} is ${percent(score)}, budget ${percent(budget)}: ${causes.join("; ") || "see the report"}`);
    return `❌ **${percent(score)}**`;
  });
  return `| \`${page}\` | ${cells.join(" | ")} |`;
});

const lines = ["## Lighthouse scores (mobile)", ""];
if (rows.length === 0) {
  lines.push("No reports: Lighthouse did not finish a run. See the job log.");
} else {
  lines.push(
    `| Page | ${budgets.map(([category, budget]) => `${category} (min ${percent(budget)})`).join(" | ")} |`,
    `| --- |${" ---: |".repeat(budgets.length)}`,
    ...rows,
    "",
    ...(problems.length ? ["Below budget:", "", ...problems] : ["Every page meets its budgets."]),
  );
}
const summary = `${lines.join("\n")}\n`;
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
