'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, test } = require('node:test');
const { prepareRelease } = require('../scripts/tax-packs/prepare-release.cjs');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'flosalon-tax-pack-release-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));

const packs = path.join(__dirname, '..', 'main', 'tax-packs');
// Throwaway keys: the real one exists only as a repository secret.
const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
const pem = (key) => key.export({ type: 'pkcs8', format: 'pem' }).toString();
let runs = 0;

function prepare({ tag = 'tax-pack-salon-in-v1.0.0', packsDirectory = packs, key = pem(privateKey), trusted = publicKey, existing = [] } = {}) {
  const directory = path.join(root, String(runs += 1));
  fs.mkdirSync(directory);
  const existingCatalogPath = path.join(directory, 'previous.json');
  fs.writeFileSync(existingCatalogPath, JSON.stringify({ schemaVersion: 1, packs: existing }));
  const outputDirectory = path.join(directory, 'output');
  return { outputDirectory, ...prepareRelease({ tag, packsDirectory, outputDirectory, existingCatalogPath, signingKeyValue: key, ...(trusted && { trustedPublicKey: trusted }) }) };
}

test('signs and hashes the exact source bytes', () => {
  const result = prepare();
  const bytes = fs.readFileSync(path.join(result.outputDirectory, result.packAssetName));
  const signature = Buffer.from(fs.readFileSync(path.join(result.outputDirectory, result.signatureAssetName), 'utf8').trim(), 'base64');
  assert.deepEqual(bytes, fs.readFileSync(path.join(packs, 'in.json')));
  assert.equal(result.entry.digest, crypto.createHash('sha256').update(bytes).digest('hex'));
  assert.equal(crypto.verify(null, bytes, publicKey, signature), true);
  bytes[bytes.length - 3] ^= 1;
  assert.equal(crypto.verify(null, bytes, publicKey, signature), false);
  assert.match(result.entry.downloadUrl, /^https:\/\/github\.com\/FreeOpenSourcePOS\/FloSalon-Plugins\/releases\/download\/tax-pack-salon-in-v1\.0\.0\//);
});

test('refuses a key that FloSalon does not trust, and writes nothing', () => {
  const other = crypto.generateKeyPairSync('ed25519').publicKey;
  assert.throws(() => prepare({ trusted: other }), /does not match/);
  assert.equal(fs.existsSync(path.join(root, String(runs), 'output')), false);
  // By default the key in this repository counts, which a throwaway key never matches.
  assert.throws(() => prepare({ trusted: null, key: pem(crypto.generateKeyPairSync('ed25519').privateKey) }), /does not match/);
});

test('the version in the tag picks between two versions of a pack', () => {
  assert.equal(prepare({ tag: 'tax-pack-salon-vn-v1.1.0' }).entry.version, '1.1.0');
  assert.equal(prepare({ tag: 'tax-pack-salon-vn-v1.0.0' }).entry.version, '1.0.0');
});

test('replaces the previous version in the catalog and keeps other packs', () => {
  const existing = [{ id: 'salon-in', version: '0.9.0' }, { id: 'salon-fr', version: '1.0.0' }];
  assert.deepEqual(prepare({ existing }).catalog.packs.map((entry) => `${entry.id}@${entry.version}`), ['salon-fr@1.0.0', 'salon-in@1.0.0']);
});

test('refuses unknown tags, invalid packs and unusable keys', () => {
  assert.throws(() => prepare({ tag: 'tax-pack-salon-in-v1.0' }), /Tag must match/);
  assert.throws(() => prepare({ tag: 'tax-pack-salon-in-v9.0.0' }), /No pack has id/);
  assert.throws(() => prepare({ key: 'not a key' }), Error);
  const { privateKey: rsa } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  assert.throws(() => prepare({ key: pem(rsa) }), /must be an Ed25519 private key/);
  const broken = path.join(root, 'broken');
  fs.mkdirSync(broken);
  const pack = JSON.parse(fs.readFileSync(path.join(packs, 'in.json'), 'utf8'));
  fs.writeFileSync(path.join(broken, 'in.json'), JSON.stringify({ ...pack, sources: [] }));
  assert.throws(() => prepare({ packsDirectory: broken }), /sources must list/);
});
