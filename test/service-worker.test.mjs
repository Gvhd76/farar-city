import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
const versionSource = await readFile(new URL('../version.js', import.meta.url), 'utf8');

function createWorker({ failInstall = false } = {}) {
  const handlers = {};
  const cacheData = new Map([['farar-1.19.1', new Set(['./index.html'])]]);
  const cache = {
    addAll: async (assets) => {
      if (failInstall) throw new Error('asset download failed');
      for (const asset of assets) cacheData.get('farar-1.19.2').add(asset);
    },
  };
  const self = {
    addEventListener: (name, handler) => {
      handlers[name] = handler;
    },
    skipWaiting: async () => {},
  };
  const context = {
    self,
    clients: { claim: async () => {} },
    caches: {
      open: async (name) => {
        if (!cacheData.has(name)) cacheData.set(name, new Set());
        return cache;
      },
      keys: async () => [...cacheData.keys()],
      delete: async (name) => cacheData.delete(name),
      match: async () => undefined,
    },
    importScripts: () => vm.runInNewContext(versionSource, { self }),
    location: { origin: 'https://example.test' },
    URL,
    Response,
    fetch: async () => {
      throw new Error('offline');
    },
  };
  vm.runInNewContext(source, context);
  return { handlers, cacheData };
}

async function runLifecycle(handler) {
  let promise;
  handler({ waitUntil: (value) => (promise = value) });
  await promise;
}

test('installs the current app version assets before deleting old caches', async () => {
  const { handlers, cacheData } = createWorker();
  await runLifecycle(handlers.install);
  assert.deepEqual([...cacheData.get('farar-1.19.1')], ['./index.html']);
  await runLifecycle(handlers.activate);
  assert.equal(cacheData.has('farar-1.19.1'), false);
  assert.ok(cacheData.get('farar-1.19.2').has('./index.html'));
  for (const asset of ['./app.js', './errors.js', './version.js', './online-api.mjs', './api-config.js']) {
    assert.ok(cacheData.get('farar-1.19.2').has(asset), `${asset} should be precached`);
  }
});

test('keeps the previous cache when fetching a new version asset fails', async () => {
  const { handlers, cacheData } = createWorker({ failInstall: true });
  await assert.rejects(runLifecycle(handlers.install), /asset download failed/);
  assert.equal(cacheData.has('farar-1.19.1'), true);
  assert.equal(cacheData.get('farar-1.19.2').size, 0);
});

test('uses the shared application version for the cache name', async () => {
  const { handlers, cacheData } = createWorker();
  await runLifecycle(handlers.install);
  assert.equal(cacheData.has('farar-1.19.2'), true);
});
