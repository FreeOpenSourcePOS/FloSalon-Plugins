#!/usr/bin/env node

'use strict';

// Checks every pack in main/tax-packs. The app repeats stricter checks before activation.

const fs = require('fs');
const path = require('path');

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const VERSION = /^\d+\.\d+\.\d+$/;
const LINE_KINDS = ['product', 'packaging', 'delivery', 'service_charge', 'addon'];
const ROUNDING = ['half_up', 'half_even', 'floor', 'ceiling'];
const BEHAVIORS = ['country_default', 'inclusive', 'exclusive', 'exempt'];

function isDate(value) {
  if (!DATE.test(value || '')) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

function isRate(value) {
  return typeof value === 'string' && /^\d+(\.\d+)?$/.test(value) && Number(value) <= 100;
}

function isWebUrl(value) {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Returns the problems found; an empty list means the pack is valid. */
function validatePack(pack) {
  const problems = [];
  const check = (passed, message) => { if (!passed) problems.push(message); };
  const categories = Array.isArray(pack.categories) ? pack.categories : [];
  const rules = Array.isArray(pack.rules) ? pack.rules : [];
  const categoryIds = new Set(categories.map((category) => category.id));
  const rulesById = new Map(rules.map((rule) => [rule.id, rule]));

  check(pack.schemaVersion === 1, 'schemaVersion must be 1');
  check(pack.app === 'flosalon', 'app must be "flosalon"');
  check(/^[A-Z]{2}$/.test(pack.country || ''), 'country must be an ISO 3166 code');
  check(pack.id === `salon-${String(pack.country).toLowerCase()}`, 'id must be salon-<country>');
  check(pack.publisher === 'FreeOpenSourcePOS', 'publisher must be FreeOpenSourcePOS');
  check(['official', 'community'].includes(pack.sourceType), 'sourceType must be official or community');
  check(VERSION.test(pack.version || ''), 'version must be X.Y.Z');
  check(VERSION.test(pack.minFloVersion || ''), 'minFloVersion must be X.Y.Z');
  check(/^[A-Z]{3}$/.test(pack.currency || ''), 'currency must be an ISO 4217 code');
  check(pack.jurisdiction && pack.registrationNumberLabel, 'jurisdiction and registrationNumberLabel are required');
  check(typeof pack.inclusivePricingDefault === 'boolean', 'inclusivePricingDefault must be true or false');
  check(isDate(pack.effectiveFrom) && isDate(pack.publishedAt), 'effectiveFrom and publishedAt must be dates');
  check(pack.effectiveTo === undefined || (isDate(pack.effectiveTo) && pack.effectiveTo >= pack.effectiveFrom), 'effectiveTo must be a date on or after effectiveFrom');

  check(isDate(pack.reviewedAt), 'reviewedAt must be a date');
  check(Array.isArray(pack.sources) && pack.sources.length > 0 && pack.sources.every(isWebUrl), 'sources must list https URLs');
  check(typeof pack.notes === 'string' && pack.notes.length > 0, 'notes are required');

  check(categories.length > 0 && categoryIds.size === categories.length, 'category ids must be unique');
  check(rulesById.size === rules.length, 'rule ids must be unique');
  for (const category of categories) {
    check(category.label, `category ${category.id} needs a label`);
    check(category.defaultBehavior === undefined || BEHAVIORS.includes(category.defaultBehavior), `category ${category.id} has an unknown defaultBehavior`);
    check((category.ruleIds || []).every((id) => rulesById.get(id)?.categoryIds?.includes(category.id)), `category ${category.id} and its rules must refer to each other`);
    check(category.defaultBehavior === 'exempt' || category.ruleIds?.length > 0, `category ${category.id} needs a rule or must be exempt`);
  }
  check(categories.some((category) => category.defaultBehavior === 'exempt'), 'an exempt category is required, so a product can be left untaxed');
  for (const rule of rules) {
    check(rule.label, `rule ${rule.id} needs a label`);
    check(rule.type === 'percent' && isRate(rule.rate), `rule ${rule.id} needs a percent rate from 0 to 100, as text`);
    check(rule.categoryIds?.length > 0 && rule.categoryIds.every((id) => categoryIds.has(id)), `rule ${rule.id} refers to an unknown category`);
    check((rule.baseRuleIds || []).every((id) => rulesById.has(id)), `rule ${rule.id} refers to an unknown base rule`);
  }
  check(LINE_KINDS.every((kind) => categoryIds.has(pack.defaultCategories?.[kind])), 'defaultCategories must name a category for every line kind');
  check(['service', 'retail'].every((kind) => categoryIds.has(pack.defaultCategoriesByProductKind?.[kind])), 'defaultCategoriesByProductKind must name a service and a retail category');
  check(categoryIds.has(pack.unclassifiedCategoryId), 'unclassifiedCategoryId must be a category');

  const tax = pack.taxRounding || {};
  check(['unit', 'line', 'document'].includes(tax.scope) && ROUNDING.includes(tax.method) && Number.isInteger(tax.decimalPlaces)
    && tax.decimalPlaces >= 0 && tax.decimalPlaces <= 6 && tax.remainderAllocation === 'largest_remainder', 'taxRounding is incomplete');
  check(Number(pack.payableRounding?.increment) > 0 && ROUNDING.includes(pack.payableRounding?.method), 'payableRounding is incomplete');
  check(!('signature' in pack) && !('signed' in pack), 'a source pack must not claim to be signed');
  return problems;
}

function main() {
  const directory = path.resolve(__dirname, '..', '..', 'main', 'tax-packs');
  const seen = new Set();
  let failed = false;
  const files = fs.readdirSync(directory).filter((file) => file.endsWith('.json')).sort();
  for (const file of files) {
    const pack = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8'));
    const problems = validatePack(pack);
    const key = `${pack.id}@${pack.version}`;
    if (seen.has(key)) problems.push(`${key} is defined twice`);
    seen.add(key);
    for (const problem of problems) console.error(`${file}: ${problem}`);
    failed ||= problems.length > 0;
  }
  if (failed) process.exit(1);
  console.log(`${files.length} packs are valid`);
}

if (require.main === module) main();

module.exports = { validatePack };
