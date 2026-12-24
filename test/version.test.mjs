import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('../version.js', import.meta.url), 'utf8');

test('shares one application version with the page and the service worker', () => {
  const displayed = [];
  const self = {};
  vm.runInNewContext(source, {
    self,
    document: {
      querySelectorAll: (selector) => {
        assert.equal(selector, '[data-app-version]');
        return [{ set textContent(value) { displayed.push(value); } }];
      },
    },
  });
  assert.equal(self.FARAR_APP_VERSION, '1.19.2');
  assert.deepEqual(displayed, ['۱.۱۹.۲']);
});
