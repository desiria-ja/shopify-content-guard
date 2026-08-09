import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCsvPair, makeRollbackCsv } from "../src/guard.js";

const before = [
  "Handle,Title,Body (HTML),SEO Title,SEO Description",
  'linen-shirt,Linen Shirt,"<p>Soft linen shirt.</p>",Summer linen shirt,Breathable shirt for summer.',
  "",
].join("\n");

test("fails when product description is copied into SEO description", () => {
  const after = [
    "Handle,Title,Body (HTML),SEO Title,SEO Description",
    'linen-shirt,Linen Shirt,"<p>New AI copy.</p>",Summer linen shirt,"<p>New AI copy.</p>"',
    "",
  ].join("\n");

  const report = analyzeCsvPair(before, after);

  assert.equal(report.ok, false);
  assert.equal(report.summary.failCount, 2);
  assert.deepEqual(report.risks.map((risk) => risk.code), [
    "seo_description_changed",
    "description_copied_to_seo",
  ]);
  assert.equal(report.summary.rollbackRows, 1);
});

test("allows intentional SEO edits but enforces Shopify length limits", () => {
  const longTitle = "x".repeat(71);
  const after = [
    "Handle,Title,Body (HTML),SEO Title,SEO Description",
    `linen-shirt,Linen Shirt,"<p>Soft linen shirt.</p>",${longTitle},Short meta`,
    "",
  ].join("\n");

  const report = analyzeCsvPair(before, after, { allowSeo: true });

  assert.equal(report.ok, false);
  assert.deepEqual(report.risks.map((risk) => risk.code), ["seo_title_too_long"]);
});

test("writes rollback csv for changed products", () => {
  const after = [
    "Handle,Title,Body (HTML),SEO Title,SEO Description",
    'linen-shirt,Linen Shirt,"<p>New AI copy.</p>",Summer linen shirt,Breathable shirt for summer.',
    "",
  ].join("\n");

  const report = analyzeCsvPair(before, after);
  const rollback = makeRollbackCsv(before, report.rollbackRecords);

  assert.match(rollback, /Soft linen shirt/);
  assert.match(rollback, /Breathable shirt for summer/);
});

test("supports current Shopify CSV header names", () => {
  const currentBefore = [
    "URL handle,Title,Description,SEO title,SEO description",
    "mug,Mug,Original,Original title,Original meta",
    "",
  ].join("\n");
  const currentAfter = [
    "URL handle,Title,Description,SEO title,SEO description",
    "mug,Mug,Original,Original title,Original meta",
    "",
  ].join("\n");

  const report = analyzeCsvPair(currentBefore, currentAfter);

  assert.equal(report.ok, true);
  assert.equal(report.summary.beforeRows, 1);
});
