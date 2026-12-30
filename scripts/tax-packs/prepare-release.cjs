#!/usr/bin/env node

'use strict';

const fs = require('fs');
const path = require('path');
const { createHash, createPrivateKey, sign, verify } = require('crypto');
const { validatePack } = require('./validate-packs.cjs');

const REPOSITORY = 'FreeOpenSourcePOS/FloSalon-Plugins';
const TAG_PATTERN = /^tax-pack-([a-z0-9][a-z0-9-]*)-v(\d+\.\d+\.\d+)$/;

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 2) {
    const name = argv[index];
    const value = argv[index + 1];
    if (!name?.startsWith('--') || !value) throw new Error(`Invalid argument: ${name || ''}`);
    args[name.slice(2)] = value;
  }
  return args;
}

function loadSigningKey(value) {
  if (!value) throw new Error('TAX_PACK_SIGNING_KEY is required');
  let key;
  if (value.includes('BEGIN PRIVATE KEY')) {
    key = createPrivateKey(value);
  } else {
    const decoded = Buffer.from(value, 'base64');
    const decodedText = decoded.toString('utf8');
    key = decodedText.includes('BEGIN PRIVATE KEY')
      ? createPrivateKey(decodedText)
      : createPrivateKey({ key: decoded, format: 'der', type: 'pkcs8' });
  }
  if (key.asymmetricKeyType !== 'ed25519') {
    throw new Error('TAX_PACK_SIGNING_KEY must be an Ed25519 private key');
  }
  return key;
}

function readPackForTag(tag, packsDirectory) {
  const match = TAG_PATTERN.exec(tag);
  if (!match) throw new Error('Tag must match tax-pack-<pack-id>-vX.Y.Z');
  const [, packId, version] = match;
  for (const file of fs.readdirSync(packsDirectory).filter((name) => name.endsWith('.json')).sort()) {
    const artifactJson = fs.readFileSync(path.join(packsDirectory, file), 'utf8');
    const pack = JSON.parse(artifactJson);
    if (pack.id !== packId || pack.version !== version) continue;
    const problems = validatePack(pack);
    if (problems.length) throw new Error(`${file} is not valid: ${problems.join('; ')}`);
    return { pack, artifactJson };
  }
  throw new Error(`No pack has id ${packId} and version ${version}`);
}

function loadExistingCatalog(filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    return { schemaVersion: 1, generatedAt: new Date(0).toISOString(), packs: [] };
  }
  const catalog = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (catalog.schemaVersion !== 1 || !Array.isArray(catalog.packs)) {
    throw new Error('Existing catalog has an unsupported schema');
  }
  return catalog;
}

function prepareRelease({
  tag,
  packsDirectory,
  outputDirectory,
  existingCatalogPath,
  signingKeyValue,
  trustedPublicKey = fs.readFileSync(path.join(__dirname, 'trusted-public-key.pem'), 'utf8'),
  generatedAt = new Date().toISOString(),
}) {
  const { pack, artifactJson } = readPackForTag(tag, packsDirectory);
  const signingKey = loadSigningKey(signingKeyValue);
  const digest = createHash('sha256').update(artifactJson, 'utf8').digest('hex');
  const signatureBytes = sign(null, Buffer.from(artifactJson, 'utf8'), signingKey);
  if (!verify(null, Buffer.from(artifactJson, 'utf8'), trustedPublicKey, signatureBytes)) {
    throw new Error('TAX_PACK_SIGNING_KEY does not match trusted-public-key.pem, so FloSalon would refuse this pack');
  }
  const signature = signatureBytes.toString('base64');
  const packAssetName = `${pack.id}-v${pack.version}.json`;
  const signatureAssetName = `${packAssetName}.sig`;
  const releaseBaseUrl = `https://github.com/${REPOSITORY}/releases/download/${tag}`;
  const entry = {
    id: pack.id,
    publisher: pack.publisher,
    country: pack.country,
    jurisdiction: pack.jurisdiction,
    version: pack.version,
    publishedAt: pack.publishedAt,
    minFloVersion: pack.minFloVersion,
    downloadUrl: `${releaseBaseUrl}/${packAssetName}`,
    signatureUrl: `${releaseBaseUrl}/${signatureAssetName}`,
    digest,
  };

  const existingCatalog = loadExistingCatalog(existingCatalogPath);
  const previousEntries = existingCatalog.packs.filter((candidate) => candidate.id !== pack.id);
  const catalog = {
    schemaVersion: 1,
    generatedAt,
    packs: [...previousEntries, entry].sort((left, right) => left.id.localeCompare(right.id)),
  };

  fs.mkdirSync(outputDirectory, { recursive: true });
  fs.writeFileSync(path.join(outputDirectory, packAssetName), artifactJson);
  fs.writeFileSync(path.join(outputDirectory, signatureAssetName), `${signature}\n`);
  fs.writeFileSync(path.join(outputDirectory, 'catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`);
  return { packAssetName, signatureAssetName, catalog, entry };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const repositoryRoot = path.resolve(__dirname, '..', '..');
  const result = prepareRelease({
    tag: args.tag,
    packsDirectory: path.join(repositoryRoot, 'main', 'tax-packs'),
    outputDirectory: path.resolve(args.output),
    existingCatalogPath: args.catalog ? path.resolve(args.catalog) : undefined,
    signingKeyValue: process.env.TAX_PACK_SIGNING_KEY,
  });
  console.log(`Prepared signed tax pack ${result.entry.id}@${result.entry.version}`);
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(`::error::${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

module.exports = {
  TAG_PATTERN,
  loadSigningKey,
  prepareRelease,
  readPackForTag,
};
