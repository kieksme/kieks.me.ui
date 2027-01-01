import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { publishToGitHub } from './publish-github.mjs';

// `.invalid` never resolves: if the registry override stopped working, nothing could leave the machine.
const manifest = { name: '@kieksme/release-test-fixture', version: '1.0.0', publishConfig: { access: 'public', registry: 'https://registry.invalid' } };
let dir;
let server;
let registry;
let shasum;
let respond;
const requests = [];

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'kieksme-github-test-'));
  await writeFile(join(dir, 'package.json'), JSON.stringify(manifest));
  execFileSync('npm', ['pack', '--pack-destination', dir], { cwd: dir, stdio: 'ignore' });
  shasum = createHash('sha1').update(await readFile(join(dir, 'kieksme-release-test-fixture-1.0.0.tgz'))).digest('hex');
  server = createServer((request, response) => {
    requests.push({ method: request.method, url: request.url, auth: request.headers.authorization });
    request.resume();
    request.on('end', () => {
      const [status, body] = request.method === 'GET' ? respond() : [201, {}];
      response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  registry = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.close();
  await rm(dir, { recursive: true, force: true });
});

const run = async (answer) => {
  requests.length = 0;
  respond = () => answer;
  await publishToGitHub({ manifests: [manifest], releaseDir: dir, token: 'test-token', registry });
  return requests.filter((request) => request.method === 'PUT');
};

test('a new package is published to the given registry despite publishConfig', async () => {
  const [put, ...rest] = await run([404, {}]);
  assert.equal(rest.length, 0);
  assert.match(put.url, /release-test-fixture/);
  assert.equal(put.auth, 'Bearer test-token');
});

test('an identical published version is skipped', async () => {
  assert.deepEqual(await run([200, { versions: { '1.0.0': { dist: { shasum } } } }]), []);
});

test('different content and registry errors stop without publishing', async () => {
  await assert.rejects(run([200, { versions: { '1.0.0': { dist: { shasum: 'other' } } } }]), /different content/);
  await assert.rejects(run([401, {}]), /HTTP 401/);
  assert.equal(requests.some((request) => request.method === 'PUT'), false);
});

test('a token is required', async () => {
  await assert.rejects(publishToGitHub({ manifests: [manifest], releaseDir: dir, token: '', registry }), /NODE_AUTH_TOKEN/);
});
