import { createHash } from "node:crypto";
import { parseCsv, stringifyCsv } from "./csv.js";

const FIELD_CANDIDATES = {
  handle: ["URL handle", "Handle"],
  title: ["Title"],
  description: ["Description", "Body (HTML)"],
  seoTitle: ["SEO title", "SEO Title"],
  seoDescription: ["SEO description", "SEO Description"],
};

export function analyzeCsvPair(beforeText, afterText, options = {}) {
  const allowSeo = Boolean(options.allowSeo);
  const before = parseCsv(beforeText);
  const after = parseCsv(afterText);
  const beforeFields = resolveFields(before.headers);
  const afterFields = resolveFields(after.headers);

  const errors = [];
  for (const required of ["handle", "title", "description"]) {
    if (!beforeFields[required]) {
      errors.push({ code: "missing_before_column", field: required, message: `before CSV is missing ${required}` });
    }
    if (!afterFields[required]) {
      errors.push({ code: "missing_after_column", field: required, message: `after CSV is missing ${required}` });
    }
  }

  if (errors.length > 0) {
    return buildReport({ before, after, beforeFields, afterFields, risks: errors, rollbackRecords: [] });
  }

  const beforeByHandle = indexByHandle(before.records, beforeFields.handle);
  const afterByHandle = indexByHandle(after.records, afterFields.handle);
  const risks = [...beforeByHandle.risks, ...afterByHandle.risks];
  const rollbackRecords = [];

  for (const afterItem of after.records) {
    const handle = normalizeHandle(afterItem.record[afterFields.handle]);
    if (!handle) {
      risks.push(risk("missing_handle", "fail", afterItem.rowNumber, "", "Row has no product handle."));
      continue;
    }

    const beforeItem = beforeByHandle.map.get(handle);
    if (!beforeItem) {
      risks.push(risk("new_product_unchecked", "warn", afterItem.rowNumber, handle, "No matching product exists in the before CSV."));
      continue;
    }

    const afterRecord = afterItem.record;
    const beforeRecord = beforeItem.record;
    const beforeDescription = fieldValue(beforeRecord, beforeFields.description);
    const afterDescription = fieldValue(afterRecord, afterFields.description);
    const beforeSeoTitle = fieldValue(beforeRecord, beforeFields.seoTitle);
    const afterSeoTitle = fieldValue(afterRecord, afterFields.seoTitle);
    const beforeSeoDescription = fieldValue(beforeRecord, beforeFields.seoDescription);
    const afterSeoDescription = fieldValue(afterRecord, afterFields.seoDescription);

    const changed = (
      beforeDescription !== afterDescription ||
      beforeSeoTitle !== afterSeoTitle ||
      beforeSeoDescription !== afterSeoDescription
    );
    if (changed) {
      rollbackRecords.push(beforeRecord);
    }

    if (normalizeText(beforeDescription) && !normalizeText(afterDescription)) {
      risks.push(risk("description_erased", "fail", afterItem.rowNumber, handle, "Existing product description would be erased."));
    }

    if (!allowSeo && beforeSeoTitle !== afterSeoTitle) {
      risks.push(risk("seo_title_changed", "fail", afterItem.rowNumber, handle, "SEO title changed without --allow-seo."));
    }

    if (!allowSeo && beforeSeoDescription !== afterSeoDescription) {
      risks.push(risk("seo_description_changed", "fail", afterItem.rowNumber, handle, "SEO description changed without --allow-seo."));
    }

    if (afterSeoTitle.length > 70) {
      risks.push(risk("seo_title_too_long", "fail", afterItem.rowNumber, handle, "SEO title exceeds Shopify's 70 character limit."));
    }

    if (stripHtml(afterSeoDescription).length > 320) {
      risks.push(risk("seo_description_too_long", "fail", afterItem.rowNumber, handle, "SEO description exceeds Shopify's 320 character limit."));
    }

    if (afterSeoDescription && normalizeText(stripHtml(afterDescription)) === normalizeText(stripHtml(afterSeoDescription))) {
      risks.push(risk("description_copied_to_seo", "fail", afterItem.rowNumber, handle, "Product description and SEO description are identical."));
    }
  }

  return buildReport({ before, after, beforeFields, afterFields, risks, rollbackRecords });
}

export function makeRollbackCsv(beforeText, rollbackRecords) {
  const before = parseCsv(beforeText);
  return stringifyCsv(before.headers, rollbackRecords);
}

function buildReport({ before, after, beforeFields, afterFields, risks, rollbackRecords }) {
  const failCount = risks.filter((item) => item.severity === "fail").length;
  const warnCount = risks.filter((item) => item.severity === "warn").length;
  return {
    ok: failCount === 0,
    summary: {
      beforeRows: before.records.length,
      afterRows: after.records.length,
      failCount,
      warnCount,
      rollbackRows: rollbackRecords.length,
    },
    fields: {
      before: beforeFields,
      after: afterFields,
    },
    risks,
    rollbackRecords,
    checksum: sha256(JSON.stringify({ risks, rollbackRecords })),
  };
}

function resolveFields(headers) {
  const resolved = {};
  for (const [key, candidates] of Object.entries(FIELD_CANDIDATES)) {
    resolved[key] = candidates.find((candidate) => headers.includes(candidate)) ?? null;
  }
  return resolved;
}

function indexByHandle(records, handleField) {
  const map = new Map();
  const risks = [];
  const seen = new Set();

  for (const item of records) {
    const handle = normalizeHandle(item.record[handleField]);
    if (!handle) {
      continue;
    }
    if (seen.has(handle)) {
      risks.push(risk("duplicate_handle", "fail", item.rowNumber, handle, "Duplicate product handle in CSV."));
      continue;
    }
    seen.add(handle);
    map.set(handle, item);
  }

  return { map, risks };
}

function fieldValue(record, field) {
  if (!field) {
    return "";
  }
  return record[field] ?? "";
}

function risk(code, severity, rowNumber, handle, message) {
  return { code, severity, rowNumber, handle, message };
}

function normalizeHandle(value) {
  return String(value ?? "").trim().toLowerCase();
}

function normalizeText(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function stripHtml(value) {
  return String(value ?? "").replace(/<[^>]*>/g, " ");
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}
