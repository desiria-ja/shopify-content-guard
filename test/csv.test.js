import test from "node:test";
import assert from "node:assert/strict";
import { parseCsv, stringifyCsv } from "../src/csv.js";

test("parses quoted commas, escaped quotes, and multiline fields", () => {
  const parsed = parseCsv('Handle,Title,Description\nhat,"Wide, hat","Line 1\nLine ""2"""\n');

  assert.deepEqual(parsed.headers, ["Handle", "Title", "Description"]);
  assert.equal(parsed.records[0].record.Title, "Wide, hat");
  assert.equal(parsed.records[0].record.Description, 'Line 1\nLine "2"');
});

test("stringifies fields that need escaping", () => {
  const csv = stringifyCsv(["Handle", "Description"], [
    { Handle: "hat", Description: 'Line 1\nLine "2"' },
  ]);

  assert.equal(csv, 'Handle,Description\nhat,"Line 1\nLine ""2"""\n');
});
