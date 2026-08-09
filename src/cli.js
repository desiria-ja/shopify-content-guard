import { readFile, writeFile } from "node:fs/promises";
import { analyzeCsvPair, makeRollbackCsv } from "./guard.js";

export async function runCli(argv) {
  const args = parseArgs(argv);

  if (args.help) {
    console.log(helpText());
    return;
  }

  if (!args.before || !args.after) {
    throw new Error("Usage error: --before and --after are required. Run with --help for details.");
  }

  const [beforeText, afterText] = await Promise.all([
    readFile(args.before, "utf8"),
    readFile(args.after, "utf8"),
  ]);
  const report = analyzeCsvPair(beforeText, afterText, { allowSeo: args.allowSeo });

  if (args.rollback) {
    await writeFile(args.rollback, makeRollbackCsv(beforeText, report.rollbackRecords));
  }

  const publicReport = { ...report };
  delete publicReport.rollbackRecords;

  if (args.out) {
    await writeFile(args.out, `${JSON.stringify(publicReport, null, 2)}\n`);
  }

  console.log([
    `ok: ${publicReport.ok}`,
    `rows: before=${publicReport.summary.beforeRows} after=${publicReport.summary.afterRows}`,
    `risks: fail=${publicReport.summary.failCount} warn=${publicReport.summary.warnCount}`,
    `rollback_rows: ${publicReport.summary.rollbackRows}`,
  ].join("\n"));

  if (!publicReport.ok) {
    process.exitCode = 1;
  }
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      args.help = true;
    } else if (arg === "--allow-seo") {
      args.allowSeo = true;
    } else if (["--before", "--after", "--out", "--rollback"].includes(arg)) {
      const value = argv[i + 1];
      if (!value || value.startsWith("--")) {
        throw new Error(`Usage error: ${arg} needs a value.`);
      }
      args[arg.slice(2)] = value;
      i += 1;
    } else {
      throw new Error(`Usage error: unknown argument ${arg}`);
    }
  }
  return args;
}

function helpText() {
  return `shopify-content-guard

Preflight Shopify product CSV edits before importing AI-generated copy.

Usage:
  shopify-content-guard --before products-before.csv --after products-after.csv --out report.json --rollback rollback.csv

Options:
  --before FILE     Shopify product export before AI or bulk edits.
  --after FILE      Proposed CSV to import.
  --out FILE        Write JSON report.
  --rollback FILE   Write rollback CSV containing original rows for changed products.
  --allow-seo       Permit SEO title/description changes, while still enforcing length and duplication checks.
  --help            Show this help.
`;
}
