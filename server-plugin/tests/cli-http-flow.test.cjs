const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const plugin = require('../index.cjs');
const versions = require('../engines/manifest.json').engines;
const tick = () => new Promise(resolve => setImmediate(resolve));

test('installed router connects browser, CLI output/input and Relay reconciliation', async t => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'verba-http-flow-'));
    const previous = process.env.VERBA_CODEX_EXECUTABLE;
    const bridgeKey = Symbol.for('verba.relay-status.v1');
    const previousBridge = globalThis[bridgeKey];
    const executable = path.join(root, 'codex');
    await fs.writeFile(executable, `#!/usr/bin/env node
let prompt='';process.stdin.on('data',chunk=>prompt+=chunk);
process.stdin.on('end',()=>{
 const ids=[...new Set([...prompt.matchAll(/"id"\\s*:\\s*"(seg_\\d+)"/g)].map(m=>m[1]))];
 console.log(JSON.stringify({segments:(ids.length?ids:['seg_0000']).map(id=>({id,translation:prompt.includes('입력_테스트')?'Hello.':'안녕하세요.'}))}));
});
`);
    await fs.chmod(executable, 0o755);process.env.VERBA_CODEX_EXECUTABLE = executable;
    const routes = new Map();
    t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.now() });
    await plugin.init(Object.fromEntries(['get','post','delete'].map(method=>[method,(route,handler)=>routes.set(method.toUpperCase()+' '+route,handler)])));
    t.after(async () => {
        plugin.exit();
        if (previous === undefined) delete process.env.VERBA_CODEX_EXECUTABLE; else process.env.VERBA_CODEX_EXECUTABLE = previous;
        if (previousBridge === undefined) delete globalThis[bridgeKey]; else globalThis[bridgeKey] = previousBridge;
        await fs.rm(root, { recursive: true, force: true });
    });
    async function request(url, init = {}) {
        const parsed = new URL(url, 'http://localhost');
        const route = parsed.pathname.replace('/api/plugins/verba-server', '');
        const method = init.method || 'GET';let handler = routes.get(method+' '+route), params = {};
        if (!handler) {
            const match = route.match(/^\/jobs\/([a-f0-9]{32})(\/cancel)?$/);
            if (match) { params.id = match[1]; handler = routes.get(method+' /jobs/:id'+(match[2]||'')); }
        }
        assert.ok(handler, method+' '+route);
        let body, status = 200;
        await handler({ body: init.body ? JSON.parse(init.body) : undefined, query: Object.fromEntries(parsed.searchParams), params,
            user: { profile: { handle: 'fixture' } }, headers: {}, socket: { localAddress: '127.0.0.1', localPort: 8000 } },
        { set() {}, once() {}, status(value) { status = value;return this; }, json(value) { body = value; } });
        return Response.json(body, { status });
    }
    const stored = new Map();globalThis.fetch = request;
    globalThis.localStorage = { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) };
    globalThis.location = { origin: 'http://localhost', href: 'http://localhost/' };
    globalThis.window = { addEventListener() {} };globalThis.document = { hidden: false, addEventListener() {} };
    const { createServerClient } = await import('../../server-client.js');
    const settings = { serverTranslation: true, codexCliEnabled: true, codexCliModel: 'gpt-test', codexCliReasoning: 'high',
        translationEngine: 'ai', profileId: '', serverRetryLimit: 0, autoProfileFallback: false, dialogueEndingRepetitionReduction: false };
    const context = { getRequestHeaders: () => ({ 'Content-Type': 'application/json' }), chatId: 'fixture', name1: 'User', name2: 'Character' };
    await t.test('both browser variants return parsed CLI translations through the same router', async () => {
        for (const variant of ['verba', 'verba-deep']) {
            const client = createServerClient({ variant, version: versions[variant].version, getSettings: () => settings, getContext: () => context, isActive: () => true,
                getSnapshot: () => ({ settings: { ...settings }, nameLocks: [], character: {}, context: {} }), getGenerationOptions: () => ({ options: {} }) });
            await client.check();
            assert.equal(await client.run('input', '입력_테스트', { stage: 'input-translation' }), 'Hello.');
            const result = await client.output('Hello.', { stage: 'output-retranslation' }, () => assert.fail('unexpected browser fallback'));
            assert.equal(result.translation, '안녕하세요.');
        }
    });
    await t.test('actual plugin receives Relay state and frees all orphan reservations', async () => {
        let observations = 0;
        globalThis[bridgeKey] = { status(owner) { assert.equal(owner, 'fixture');observations++;return { state: 'missing' }; } };
        const ids = ['a','b','c','d'].map(letter => letter.repeat(32));
        for (const id of ids) {
            const response = await request('/api/plugins/verba-server/jobs', { method: 'POST', body: JSON.stringify({ id, kind: 'observed-generation', generation: {},
                snapshot: { variant: 'verba-deep', version: versions['verba-deep'].version, settings: { ...settings } } }) });
            assert.equal(response.status, 200);
        }
        t.mock.timers.tick(135000);for (let i = 0; i < 10; i++) await tick();
        assert.ok(observations >= 4);
        for (const id of ids) {
            const state = await (await request('/api/plugins/verba-server/jobs/'+id)).json();
            assert.equal(state.state, 'failed');assert.equal(state.errorCode, 'VERBA_RELAY_OBSERVATION_LOST');
        }
        t.mock.timers.reset();
        const response = await request('/api/plugins/verba-server/jobs', { method: 'POST', body: JSON.stringify({ id: 'e'.repeat(32), kind: 'request', source: 'Hello',
            snapshot: { variant: 'verba-deep', version: versions['verba-deep'].version, settings: { ...settings } } }) });
        assert.equal(response.status, 200, 'orphan jobs cannot block a fifth translation');
    });
});
