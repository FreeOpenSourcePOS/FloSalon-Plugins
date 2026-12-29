'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { buildCatalog } = require('../scripts/tax-packs/build-catalog.cjs');

function entry(id, country, version = '1.0.0') {
  const tag = `tax-pack-${id}-v${version}`;
  return {
    id,
    publisher: 'FreeOpenSourcePOS',
    country,
    version,
    downloadUrl: `https://example.test/releases/download/${tag}/${id}.json`,
  };
}

function release(own, inherited = []) {
  return { tag: `tax-pack-${own.id}-v${own.version}`, catalog: { schemaVersion: 1, packs: [...inherited, own] } };
}

const ids = (catalog) => catalog.packs.map((pack) => `${pack.id}@${pack.version}`);

test('keeps every published pack even when no catalog lists them all', () => {
  const [br, be, co] = [entry('salon-br', 'BR'), entry('salon-be', 'BE'), entry('salon-co', 'CO')];
  const releases = [release(co, [br]), release(be, [br]), release(br)];
  const expected = ['salon-be@1.0.0', 'salon-br@1.0.0', 'salon-co@1.0.0'];
  assert.deepEqual(ids(buildCatalog(releases)), expected);
  assert.deepEqual(ids(buildCatalog([...releases].reverse())), expected);
});

test('picks the highest version regardless of order', () => {
  const releases = [release(entry('salon-za', 'ZA', '1.0.10')), release(entry('salon-za', 'ZA', '1.0.9'))];
  assert.deepEqual(ids(buildCatalog(releases)), ['salon-za@1.0.10']);
});

test('ignores inherited entries that have no published release', () => {
  const draft = entry('salon-ye', 'YE');
  assert.deepEqual(ids(buildCatalog([release(entry('salon-br', 'BR'), [draft])])), ['salon-br@1.0.0']);
});

test('fails when a release lacks its own entry', () => {
  const broken = { tag: 'tax-pack-salon-be-v1.0.0', catalog: { schemaVersion: 1, packs: [] } };
  assert.throws(() => buildCatalog([broken]), /no entry for its own release/);
});
