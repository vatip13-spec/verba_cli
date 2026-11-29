import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root = fileURLToPath(new URL('..', import.meta.url));
const script = path.join(root, 'tools/check-shared-server.cjs');
const run = args => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
function fixture(t) {
    const peer = fs.mkdtempSync(path.join(os.tmpdir(), 'verba bundle peer '));
    t.after(() => fs.rmSync(peer, { recursive: true, force: true }));
    fs.cpSync(path.join(root, 'server-plugin'), path.join(peer, 'server-plugin'), { recursive: true });
    fs.mkdirSync(path.join(peer, 'tools'));
    for (const name of ['SHARED-SERVER-RELEASE.json', 'AGENTS.md', 'install-server.sh', 'tools/check-shared-server.cjs']) {
        fs.copyFileSync(path.join(root, name), path.join(peer, name));
    }
    const lock = JSON.parse(fs.readFileSync(path.join(root, 'SHARED-SERVER-RELEASE.json')));
    const own = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'))).name;
    const name = own === 'verba' ? 'verba-deep' : 'verba';
    fs.writeFileSync(path.join(peer, 'manifest.json'), JSON.stringify({ name, version: 'test-display-version' }));
    fs.writeFileSync(path.join(peer, 'index.js'), `const EXTENSION_VERSION = '${'test-display-version'}';\nconst SERVER_ENGINE_VERSION = '${lock.engineVersions[name]}';\n`);
    return peer;
}
test('bundle lock and a matching other extension pass complete server checks', t => {
    const peer = fixture(t), result = run(['--peer', peer]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);assert.equal(report.peerChecked, true);assert.ok(report.files > 50);
});
test('server file drift is rejected even when all version strings still match', t => {
    const peer = fixture(t);fs.appendFileSync(path.join(peer, 'server-plugin/jobs.cjs'), '\n// drift');
    const result = run(['--peer', peer]);assert.notEqual(result.status, 0);assert.match(result.stderr, /server-plugin directories differ/);
});
test('supported engine metadata drift is rejected', t => {
    const peer = fixture(t), filename = path.join(peer, 'server-plugin/engines/manifest.json');
    const data = JSON.parse(fs.readFileSync(filename));data.engines['verba-deep'].version = '0.6.118-cli.1';fs.writeFileSync(filename, JSON.stringify(data));
    assert.notEqual(run(['--peer', peer]).status, 0);
});
test('installer drift is rejected and a divergent peer cannot be re-locked', t => {
    const peer = fixture(t);fs.appendFileSync(path.join(peer, 'install-server.sh'), '\n# drift');
    const before = fs.readFileSync(path.join(root, 'SHARED-SERVER-RELEASE.json'));
    for (const args of [['--peer', peer], ['--peer', peer, '--write-lock']]) {
        const result = run(args);assert.notEqual(result.status, 0);assert.match(result.stderr, /Paired release file differs/);
    }
    assert.deepEqual(fs.readFileSync(path.join(root, 'SHARED-SERVER-RELEASE.json')), before);
});
