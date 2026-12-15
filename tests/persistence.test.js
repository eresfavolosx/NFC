import { test } from 'node:test';
import assert from 'node:assert/strict';

const key = 'nfc_tag_manager';
let serial = 0;

async function scenario(initial, options = {}) {
    const events = {};
    globalThis.window = {
        addEventListener(name, fn) { events[name] = fn; },
        location: {origin: 'https://example.org'},
        sessionStorage: {}
    };
    globalThis.document = {
        addEventListener(name, fn) { events[name] = fn; },
        visibilityState: 'visible'
    };
    const fixture = { raw: initial, writes: 0 };
    globalThis.localStorage = {
        getItem(k) {
            if (k !== key) return null;
            if (options.denyRead) throw new Error('Read denied');
            return fixture.raw;
        },
        setItem(k, value) {
            if (k !== key) return;
            if (options.full) throw new Error('Full storage');
            fixture.raw = value;
            fixture.writes++;
        }
    };
    const { store } = await import('../src/store.js?case=' + serial++);
    return {store, options, fixture, events};
}

test('a failed save is visible and retry writes the latest changes once', async () => {
    const {store, fixture, options, events} = await scenario(null, {full: true});
    const results = [];
    const stop = store.onStorageIssue(issue => results.push(issue));
    store.updateSettings({brandName: 'Test'});
    assert.equal(store.saveNow(), false);
    assert.equal(fixture.raw, null);
    assert.equal(store.storageIssue, 'unavailable');
    store.updateSettings({brandName: 'Final'});
    let guarded = false;
    events.beforeunload({preventDefault() { guarded = true; }});
    assert.equal(guarded, true);
    options.full = false;
    assert.equal(store.saveNow(), true);
    events.pagehide();
    assert.equal(fixture.writes, 1);
    assert.equal(JSON.parse(fixture.raw).settings.brandName, 'Final');
    assert.deepEqual(results, [null, 'unavailable', null]);
    stop();
});

test('storage denied on load cannot replace a prior copy when access returns', async () => {
    const initial = '{"links":[{"title":"Keep me"}]}';
    const {store, fixture, options} = await scenario(initial, {denyRead: true});
    assert.equal(store.storageIssue, 'unavailable');
    options.denyRead = false;
    store.setLanguage('en');
    assert.equal(store.saveNow(), false);
    assert.equal(store.storageIssue, 'changed');
    assert.equal(fixture.raw, initial);
});

test('invalid storage is kept even when the lifecycle handler fires', async () => {
    for (const initial of ['{', 'null', '[]', '{"tags":{}}', '{"settings":false}', '']) {
        const {store, fixture, events} = await scenario(initial);
        store.updateSettings({brandName: 'Never replace'});
        events.pagehide();
        assert.equal(store.storageIssue, 'unreadable');
        assert.equal(fixture.raw, initial);
        assert.equal(fixture.writes, 0);
    }
});

test('the failure listener receives only state, never saved contents', async () => {
    const {store, fixture, options} = await scenario('{}', {full: true});
    const notices=[];
    store.onStorageIssue((...args) => notices.push(args));
    store.updateSettings({brandName: 'private name'});
    store.saveNow();
    fixture.raw = '{"settings":{"brandName":"newer"}}';
    options.full = false;
    store.saveNow();
    assert.deepEqual(notices, [[null], ['unavailable'], ['changed']]);
    assert.equal(fixture.writes, 0);
    assert.equal(store.settings.brandName, 'private name');
});

test('another tab producing the same state can satisfy a pending save', async () => {
    const {store, fixture} = await scenario(null);
    let desired;
    const stop=store.subscribe(data => { desired = JSON.stringify(data); });
    store.setLanguage('en');
    fixture.raw = desired;
    assert.equal(store.saveNow(), true);
    assert.equal(fixture.writes, 0);
    assert.equal(store.storageIssue, null);
    stop();
});
