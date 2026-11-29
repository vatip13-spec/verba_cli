'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
let peer, write = false;
for (let i = 0; i < args.length; i++) {
    if (args[i] === '--peer' && args[i + 1]) peer = path.resolve(args[++i]);
    else if (args[i] === '--write-lock') write = true;
    else throw Error('Usage: check-shared-server.cjs [--peer DIRECTORY] [--write-lock]');
}
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const read = (dir, file) => fs.readFileSync(path.join(dir, file));
const json = (dir, file) => JSON.parse(read(dir, file));
function inventory(dir, prefix = '') {
    const result = {};
    for (const entry of fs.readdirSync(path.join(dir, prefix), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
        if (['.git', 'node_modules'].includes(entry.name)) continue;
        const relative = prefix ? prefix + '/' + entry.name : entry.name;
        if (entry.isSymbolicLink()) throw Error('Shared server must not contain symlinks: ' + relative);
        if (entry.isDirectory()) Object.assign(result, inventory(dir, relative));
        else if (entry.isFile()) result[relative] = digest(read(dir, relative));
    }
    return result;
}
const lockFile = 'SHARED-SERVER-RELEASE.json';
const lock = json(root, lockFile);
function validate(dir) {
    const manifest = json(dir, 'manifest.json');
    assert.ok(Object.hasOwn(lock.engineVersions, manifest.name), 'Unknown extension variant: ' + dir);
    const source = read(dir, 'index.js').toString();
    assert.equal(source.match(/const EXTENSION_VERSION = '([^']+)';/)?.[1], manifest.version, 'Browser display version differs');
    const engineManifest = json(dir, 'server-plugin/engines/manifest.json');
    assert.equal(source.match(/const SERVER_ENGINE_VERSION = '([^']+)';/)?.[1], engineManifest.engines[manifest.name]?.version, 'Browser/server engine version differs');
    assert.equal(json(dir, 'server-plugin/package.json').version, lock.serverVersion, 'Shared server release differs');
    for (const [variant, version] of Object.entries(lock.engineVersions)) {
        const engine = engineManifest.engines[variant];
        assert.equal(engine?.version, version, 'Supported engine differs: ' + variant);
        assert.equal(digest(read(dir, 'server-plugin/engines/' + variant + '.mjs')), engine.hash, 'Engine hash differs: ' + variant);
    }
    assert.deepEqual(Object.keys(engineManifest.engines).sort(), Object.keys(lock.engineVersions).sort(), 'Engine set differs');
    return inventory(path.join(dir, 'server-plugin'));
}
const files = validate(root);
if (peer) {
    assert.notEqual(peer, root, 'Peer must be the other repository');
    assert.notEqual(json(peer, 'manifest.json').name, json(root, 'manifest.json').name, 'Peer must be the other extension');
    assert.deepEqual(validate(peer), files, 'The two server-plugin directories differ');
    for (const name of ['install-server.sh', 'AGENTS.md', 'tools/check-shared-server.cjs']) {
        assert.deepEqual(read(peer, name), read(root, name), 'Paired release file differs: ' + name);
    }
}
if (write) {
    assert.ok(peer, '--write-lock requires both repositories via --peer');
    const peerLock = json(peer, lockFile);
    const metadata = value => { const { serverFiles, installerHash, ...rest } = value; return rest; };
    assert.deepEqual(metadata(peerLock), metadata(lock), 'Shared server metadata must match before locking');
    lock.serverFiles = files;
    lock.installerHash = digest(read(root, 'install-server.sh'));
    const text = JSON.stringify(lock, null, 2) + '\n';
    fs.writeFileSync(path.join(root, lockFile), text);
    fs.writeFileSync(path.join(peer, lockFile), text);
} else {
    assert.deepEqual(files, lock.serverFiles, 'Shared server differs from the locked release');
    assert.equal(digest(read(root, 'install-server.sh')), lock.installerHash, 'Installer differs from locked server release');
    if (peer) assert.deepEqual(read(peer, lockFile), read(root, lockFile), 'Shared server lock differs between repositories');
}
console.log(JSON.stringify({ release: lock.release, server: lock.serverVersion, files: Object.keys(files).length, peerChecked: Boolean(peer), written: write }));
