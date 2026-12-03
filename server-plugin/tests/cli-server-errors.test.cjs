const test = require('node:test');
const assert = require('node:assert/strict');
const { createJobs } = require('../jobs.cjs');
const { translateCodex } = require('../codex-cli.cjs');
const path = require('node:path');
const os = require('node:os');

test('missing CLI exposes a stable error code without raw process details', async () => {
    const previous = process.env.VERBA_CODEX_EXECUTABLE;
    process.env.VERBA_CODEX_EXECUTABLE = path.join(os.tmpdir(), 'verba-missing-' + process.pid, 'codex');
    try { await assert.rejects(translateCodex('Hello'), { status: 503, code: 'VERBA_CODEX_NOT_FOUND' }); }
    finally {
        if (previous === undefined) delete process.env.VERBA_CODEX_EXECUTABLE;
        else process.env.VERBA_CODEX_EXECUTABLE = previous;
    }
});
for (const code of ['VERBA_CODEX_NOT_FOUND', 'VERBA_CODEX_REQUEST_FAILED', 'VERBA_CODEX_EMPTY_RESPONSE']) {
    test(`server status retains ${code} and discards raw errors`, async () => {
        const jobs = createJobs({ engines: { verba: { createEngine: (_snapshot, transport) => ({ request: () => transport('', [{ content: 'Hello' }]) }) } },
            codexRequest: async () => { throw Object.assign(Error('PRIVATE_PROMPT_AND_PROCESS_DETAILS'), { code, status: 503 }); } });
        try {
            const job = jobs.start('owner', { id: 'a'.repeat(32), kind: 'request', source: 'Hello',
                snapshot: { variant: 'verba', settings: { codexCliEnabled: true } } }, {});
            await job.done;
            const state = jobs.status(job);
            assert.equal(state.state, 'failed'); assert.equal(state.errorCode, code);
            assert.equal(state.diagnostics.failure.code, code);
            assert.equal(state.diagnostics.failure.category, 'codex-cli');
            const failed = state.diagnostics.timeline.find(row => row.event === 'profile-request-failed');
            assert.equal(failed.profileSlot, 'CLI');
            assert.equal(failed.error.code, code);
            assert.match(state.error, /Codex CLI/); assert.doesNotMatch(JSON.stringify(state), /PRIVATE_PROMPT_AND_PROCESS_DETAILS/);
        } finally { jobs.stopAll(); }
    });
}
