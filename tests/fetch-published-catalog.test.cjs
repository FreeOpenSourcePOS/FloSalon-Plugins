'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const script = path.join(__dirname, '..', 'scripts', 'tax-packs', 'fetch-published-catalog.sh');

/** Runs the script with a stand-in for `gh`. */
function run(t, gh) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tax-pack-fetch-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  fs.writeFileSync(path.join(directory, 'gh'), `#!/usr/bin/env bash\n${gh}\n`, { mode: 0o755 });
  const work = path.join(directory, 'work');
  const { status } = spawnSync('bash', [script, 'owner/repo', work], {
    env: { ...process.env, PATH: `${directory}${path.delimiter}${process.env.PATH}` },
  });
  return { status, written: fs.existsSync(path.join(work, 'catalog.json')) };
}

test('the first release starts without a catalog', (t) => {
  assert.deepEqual(run(t, 'exit 0'), { status: 0, written: false });
});

test('a failed lookup or download stops the release', (t) => {
  assert.notEqual(run(t, 'exit 1').status, 0);
  const noDownload = 'if [ "$1" = api ]; then echo tax-pack-salon-in-v1.0.0; else exit 1; fi';
  assert.notEqual(run(t, noDownload).status, 0);
});
