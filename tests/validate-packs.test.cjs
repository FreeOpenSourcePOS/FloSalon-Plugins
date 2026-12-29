'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { validatePack } = require('../scripts/tax-packs/validate-packs.cjs');

const directory = path.join(__dirname, '..', 'main', 'tax-packs');
const read = (file) => JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8'));

test('every pack is valid', () => {
  for (const file of fs.readdirSync(directory)) assert.deepEqual(validatePack(read(file)), [], file);
});

test('reports what is wrong with a pack', () => {
  const broken = (change) => { const pack = read('in.json'); change(pack); return validatePack(pack).join('\n'); };
  assert.match(broken((pack) => { pack.app = 'flocafe'; }), /app must be/);
  assert.match(broken((pack) => { pack.sources = ['somewhere']; }), /sources/);
  assert.match(broken((pack) => { pack.rules[0].rate = 2.5; }), /percent rate/);
  assert.match(broken((pack) => { pack.rules[0].rate = '101'; }), /percent rate/);
  assert.match(broken((pack) => { pack.categories[0].ruleIds.push('missing'); }), /refer to each other/);
  assert.match(broken((pack) => { delete pack.defaultCategoriesByProductKind.retail; }), /service and a retail/);
  assert.match(broken((pack) => { pack.effectiveTo = '2020-01-01'; }), /effectiveTo/);
  assert.match(broken((pack) => { pack.signature = 'x'; }), /signed/);
});

test('packs for one country do not overlap in time', () => {
  const packs = fs.readdirSync(directory).map(read);
  for (const a of packs) for (const b of packs) {
    if (a === b || a.id !== b.id || a.version >= b.version) continue;
    assert.ok(a.effectiveTo && a.effectiveTo < b.effectiveFrom, `${a.id} ${a.version} and ${b.version}`);
  }
});
