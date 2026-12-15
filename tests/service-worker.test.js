import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { build } from 'vite';

for (const path of ['/', '/subdomains/nfc/']) {
  test(`offline shell and cache cleanup stay within ${path}`, async () => {
    const scope = 'https://example.test' + path;
    const { output } = await build({
      base: path === '/' ? '/' : './', logLevel: 'silent', build: { write: false },
    });
    const handlers = {};
    const cache = new Map();
    const prefix = 'nfc-tag-manager:' + path + ':';
    const previous = prefix + 'older';
    const unrelated = ['portfolio', 'nfc-tag-manager-demo', 'nfc-tag-manager:/another/:v1'];
    const names = new Set([...unrelated, previous, 'nfc-tag-manager-v2']);
    const self = {
      registration: { scope },
      addEventListener(type, handler) { handlers[type] = handler; },
      skipWaiting() {},
      clients: { claim() {} },
    };
    const caches = {
      keys: () => [...names],
      delete: key => names.delete(key),
      open(key) {
        assert.ok(key.startsWith(prefix));
        names.add(key);
        return {
          addAll: urls => urls.forEach(url => cache.set(url, url)),
          match: url => cache.get(url),
        };
      },
    };
    runInNewContext(output.find(file => file.fileName === 'sw.js').source, {
      self, caches, URL, Response, fetch: async () => { throw Error('offline'); },
    });
    for (const event of ['install', 'activate']) {
      let done;
      handlers[event]({ waitUntil: promise => { done = promise; } });
      await done;
    }
    assert.ok(names.has(prefix + self.__TOCAITO_SHELL__.version));
    assert.ok(!names.has(previous));
    for (const name of unrelated) assert.ok(names.has(name));
    assert.equal(names.has('nfc-tag-manager-v2'), path !== '/');
    assert.ok([...cache.keys()].every(url => url.startsWith(scope)));

    const request = (url, mode = 'cors') => {
      let result;
      handlers.fetch({ request: { method: 'GET', url, mode }, respondWith: p => { result = p; } });
      return result;
    };
    assert.equal(await request(scope + '?from=home', 'navigate'), scope);
    assert.equal(request(scope + 'api/data'), undefined);
    assert.equal(request('https://other.test/index.html'), undefined);
    const html = output.find(file => file.fileName === 'index.html').source;
    for (const [, ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const url = new URL(ref, scope).href;
      assert.equal(await request(url), url);
    }
    const manifest = JSON.parse(readFileSync('public/manifest.json', 'utf8'));
    assert.equal(new URL(manifest.start_url, scope).href, scope);
    assert.equal(new URL(manifest.scope, scope).href, scope);
    for (const icon of manifest.icons) assert.ok(cache.has(new URL(icon.src, scope).href));
  });
}
