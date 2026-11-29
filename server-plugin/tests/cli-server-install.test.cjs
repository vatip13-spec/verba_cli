const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const source = path.resolve(__dirname, '../..');

function fixture(t) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'verba bundled install '));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const st = path.join(root, 'Silly Tavern');
    const dest = path.join(st, 'plugins/verba-server');
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(st, 'server.js'), '// fixture');
    fs.writeFileSync(path.join(st, 'config.yaml'), 'keep: true');
    fs.writeFileSync(path.join(dest, 'index.cjs'), "module.exports.info={id:'verba-server'};");
    fs.writeFileSync(path.join(dest, 'legacy.txt'), 'preserve me');
    return { root, st, dest };
}
function environment() {
    const env = { ...process.env };
    for (const name of ['VERBA_SERVER_REPO_URL', 'VERBA_SERVER_INSTALL_MODE', 'VERBA_SERVER_REPO_BRANCH']) delete env[name];
    return env;
}

test('default offline install uses exact bundled CLI server, preserves backups and never calls Git', t => {
    const { root, st, dest } = fixture(t);
    const bin = path.join(root, 'bin'); fs.mkdirSync(bin);
    const gitCalled = path.join(root, 'git-called');
    fs.writeFileSync(path.join(bin, 'git'), '#!/bin/sh\ntouch "$GIT_CALLED_FILE"\nexit 99\n', { mode: 0o755 });
    const env = { ...environment(), PATH: bin + path.delimiter + process.env.PATH, GIT_CALLED_FILE: gitCalled };
    const unrelated = path.join(st, 'plugins/unrelated'); fs.mkdirSync(unrelated);
    fs.writeFileSync(path.join(unrelated, 'keep.txt'), 'unchanged');
    fs.mkdirSync(path.join(dest, '.git'));
    fs.writeFileSync(path.join(dest, '.git', 'config'), 'upstream auto-update marker');
    const script = path.join(source, 'install-server.sh');
    const result = spawnSync('bash', [script, st], { encoding: 'utf8', env });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.equal(fs.existsSync(gitCalled), false);
    assert.equal(fs.existsSync(path.join(dest, '.git')), false);
    assert.deepEqual(fs.readFileSync(path.join(dest, 'codex-cli.cjs')), fs.readFileSync(path.join(source, 'server-plugin/codex-cli.cjs')));
    assert.deepEqual(fs.readFileSync(path.join(dest, 'engines/manifest.json')), fs.readFileSync(path.join(source, 'server-plugin/engines/manifest.json')));
    assert.deepEqual(fs.readFileSync(path.join(dest, 'NOTICE')), fs.readFileSync(path.join(source, 'server-plugin/NOTICE')));
    assert.deepEqual(fs.readFileSync(path.join(dest, 'LICENSE')), fs.readFileSync(path.join(source, 'server-plugin/LICENSE')));
    assert.equal(JSON.parse(fs.readFileSync(path.join(dest, 'package.json'))).main, 'index.cjs');
    const backups = fs.readdirSync(path.join(st, '.verba-server-backups'));
    assert.equal(backups.length, 1);
    assert.equal(fs.readFileSync(path.join(st, '.verba-server-backups', backups[0], 'legacy.txt'), 'utf8'), 'preserve me');
    assert.equal(fs.readFileSync(path.join(unrelated, 'keep.txt'), 'utf8'), 'unchanged');
    assert.equal(fs.readFileSync(path.join(st, 'config.yaml'), 'utf8'), 'keep: true');
    const again = spawnSync('bash', [script, st], { encoding: 'utf8', env });
    assert.equal(again.status, 0, again.stderr || again.stdout);
    assert.equal(fs.readdirSync(path.join(st, '.verba-server-backups')).length, 2);
});

test('damaged bundled engine fails validation before moving the active server', t => {
    const { root, st, dest } = fixture(t);
    const extension = path.join(root, 'extension'); fs.mkdirSync(extension);
    fs.copyFileSync(path.join(source, 'install-server.sh'), path.join(extension, 'install-server.sh'));
    fs.cpSync(path.join(source, 'server-plugin'), path.join(extension, 'server-plugin'), { recursive: true });
    fs.appendFileSync(path.join(extension, 'server-plugin/engines/verba.mjs'), '\n// damaged');
    const result = spawnSync('bash', [path.join(extension, 'install-server.sh'), st], { encoding: 'utf8', env: environment() });
    assert.notEqual(result.status, 0);
    assert.equal(fs.readFileSync(path.join(dest, 'legacy.txt'), 'utf8'), 'preserve me');
    assert.equal(fs.readdirSync(path.join(st, '.verba-server-backups')).length, 0);
});
