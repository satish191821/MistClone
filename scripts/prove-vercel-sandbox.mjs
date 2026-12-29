import assert from 'node:assert/strict';
import { Sandbox } from '@vercel/sandbox';

// Manual provider proof. The automated test suite uses fakes.
const registry = 'registry.npmjs.org';
const manifest = { name: 'mistclone-sandbox-proof', version: '1.0.0', dependencies: { 'is-number': '7.0.0' } };
const lockfile = {
  name: manifest.name,
  version: manifest.version,
  lockfileVersion: 3,
  packages: {
    '': manifest,
    'node_modules/is-number': {
      version: '7.0.0',
      resolved: `https://${registry}/is-number/-/is-number-7.0.0.tgz`,
      integrity: 'sha512-41Cifkg6e8TylSpdtTpeLVMqvSBEVzTttHvERD741+pnZ8ANv0004MRL43QKPDlK9cGvNp6NZWZUBlbGXYxxng==',
    },
  },
};

let sandbox;
let phase = 'create restricted sandbox';
try {
  sandbox = await Sandbox.create({
    persistent: false,
    networkPolicy: { allow: { [registry]: [] } },
    ports: [],
    resources: { vcpus: 1 },
    timeout: 120_000,
    signal: AbortSignal.timeout(30_000),
  });
  const session = sandbox.currentSession();
  console.log('PASS: created disposable sandbox with npm-only egress and no exposed ports');

  phase = 'install locked dependency';
  await session.writeFiles(Object.entries({ 'package.json': manifest, 'package-lock.json': lockfile })
    .map(([path, value]) => ({ path, content: Buffer.from(JSON.stringify(value)) })));
  const install = await session.runCommand({
    cmd: 'npm',
    args: ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--fetch-retries=0', '--cache', './proof-cache'],
  });
  assert.equal(install.exitCode, 0, await install.stderr());
  const imported = await session.runCommand('node', ['-e', 'if (!require("is-number")(42)) process.exit(1)']);
  assert.equal(imported.exitCode, 0);
  console.log('PASS: npm ci downloaded the locked package and Node loaded it');

  phase = 'block request to example.com';
  const blocked = await session.runCommand('curl', [
    '--noproxy', '*', '--silent', '--show-error', '--max-time', '8', 'https://example.com/',
  ]);
  assert.equal(blocked.exitCode, 6, 'Expected the firewall to prevent DNS resolution of example.com');
  assert.match(await blocked.stderr(), /Could not resolve host: example\.com/);
  console.log('PASS: HTTPS request to example.com was blocked at DNS');

  phase = 'reattach to the running command';
  const command = await session.runCommand({
    cmd: 'sh',
    args: ['-c', 'echo before-reconnect; while [ ! -f proof-release ]; do sleep 1; done; echo after-reconnect'],
    detached: true,
  });
  const reconnected = (await Sandbox.get({ name: sandbox.name })).currentSession();
  assert.equal(reconnected.sessionId, session.sessionId);
  const attached = await reconnected.getCommand(command.cmdId);
  assert.equal(attached.exitCode, null);
  assert.equal((await reconnected.runCommand('touch', ['proof-release'])).exitCode, 0);
  const completed = await attached.wait({ signal: AbortSignal.timeout(15_000) });
  assert.equal(completed.exitCode, 0);
  assert.equal((await completed.stdout()).trim(), 'before-reconnect\nafter-reconnect');
  console.log('PASS: reattached by command ID in the original session and recovered output and exit status');
} catch (error) {
  const message = error instanceof Error ? error.message.split('\n')[0] : 'Unknown error';
  console.error(`FAIL: ${phase}: ${message}`);
  process.exitCode = 1;
} finally {
  if (sandbox) {
    await sandbox.stop({ signal: AbortSignal.timeout(20_000) });
    console.log('Stopped disposable sandbox');
  }
}
