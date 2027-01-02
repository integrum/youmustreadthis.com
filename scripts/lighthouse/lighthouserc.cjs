// Lighthouse CI budgets for the key pages: `npm run lighthouse`, after a production build.
// Scores are out of 100, on Lighthouse's default mobile profile, as the median of RUNS runs.
// Lower a budget only with the reason in a comment beside it.
const PORT = 4174;
const RUNS = 3;

const budgets = {
  performance: 90,
  seo: 95,
  accessibility: 90,
  "best-practices": 90,
};

const pages = [
  "/",
  "/books/phoenix-project/", // the largest cover file
  "/paths/engineering-craft/",
  "/books/",
];

module.exports = {
  ci: {
    collect: {
      startServerCommand: `node scripts/lighthouse/serve.mjs ${PORT}`,
      startServerReadyPattern: "Serving _site/",
      url: pages.map((page) => `http://localhost:${PORT}${page}`),
      numberOfRuns: RUNS,
      settings: {
        onlyCategories: Object.keys(budgets),
        // Google Analytics loads as it does for visitors, but test runs must not be counted as visits.
        blockedUrlPatterns: ["*/g/collect*"],
      },
    },
    assert: {
      assertions: Object.fromEntries(
        Object.entries(budgets).map(([category, budget]) => [
          `categories:${category}`,
          ["error", { minScore: budget / 100, aggregationMethod: "median" }],
        ]),
      ),
    },
    // No upload target: reports stay in .lighthouseci/, which CI keeps as a build artifact.
  },
};
