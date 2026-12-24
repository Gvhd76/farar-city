import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const css = await readFile(new URL('../style.css', import.meta.url), 'utf8');

test('keeps the landscape game rotation and provides a portrait hint', () => {
  assert.match(css, /transform:\s*translateX\(100dvw\)\s*rotate\(90deg\)/);
  assert.match(html, /id="rotateHint"[^>]*role="status"/);
  assert.match(css, /@media\s*\(orientation:\s*portrait\)\s*\{[^}]*#rotateHint\s*\{\s*display:\s*block/s);
});

test('counter-rotates portrait panels and constrains them to the viewport', () => {
  assert.match(css, /#stage #overlay\s*\{[^}]*inset:\s*auto;[^}]*right:\s*auto;[^}]*bottom:\s*auto;[^}]*transform:\s*translateY\(100dvw\)\s*rotate\(-90deg\)/s);
  assert.match(css, /#stage #overlay #panel\s*\{[^}]*width:\s*min\(94vw,\s*640px\)\s*!important;[^}]*max-height:\s*78dvh\s*!important/s);
  assert.match(css, /#panel\s*\{[^}]*overflow-y:\s*auto/s);
  assert.match(css, /body:has\(#apiNotice:not\(\[hidden\]\)\) #rotateHint\s*\{\s*display:\s*none/s);
  assert.match(css, /#apiNotice\s*\{[^}]*pointer-events:\s*none/s);
  assert.match(css, /#apiNotice button\s*\{[^}]*pointer-events:\s*auto/s);
});
