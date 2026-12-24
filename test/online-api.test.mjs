import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyApiFailure,
  createApiFetch,
  resolveApiEndpoint,
} from '../online-api.mjs';

const pagesLocation = {
  hostname: 'gvhd76.github.io',
  origin: 'https://gvhd76.github.io',
  href: 'https://gvhd76.github.io/farar-city/',
};

test('routes the official Pages host and the verified room host to the existing API', () => {
  assert.equal(
    resolveApiEndpoint('/v1/room', pagesLocation),
    'https://farar-city-rooms.foggybush33.chatgpt.site/v1/room',
  );
  assert.equal(
    resolveApiEndpoint('/v1/rally', {
      hostname: 'farar-city-rooms.foggybush33.chatgpt.site',
      origin: 'https://farar-city-rooms.foggybush33.chatgpt.site',
      href: 'https://farar-city-rooms.foggybush33.chatgpt.site/play/',
    }),
    'https://farar-city-rooms.foggybush33.chatgpt.site/v1/rally',
  );
});

test('uses an explicitly configured HTTPS API on custom deployment domains', () => {
  assert.equal(
    resolveApiEndpoint(
      '/v1/room?invite=abc',
      { hostname: 'game.example', origin: 'https://game.example', href: 'https://game.example/' },
      'https://api.example/prefix/',
    ),
    'https://api.example/prefix/v1/room?invite=abc',
  );
});

test('does not send API POSTs to a static local or unknown host', async () => {
  const calls = [];
  const errors = [];
  const fetch = createApiFetch({
    fetchImpl: async (...args) => calls.push(args),
    location: {
      hostname: 'localhost',
      origin: 'http://localhost:8000',
      href: 'http://localhost:8000/',
    },
    onError: (error) => errors.push(error),
  });

  await assert.rejects(fetch('/v1/room', { method: 'POST' }), { apiError: 'unconfigured' });
  assert.equal(calls.length, 0);
  assert.equal(errors[0].kind, 'unconfigured');
});

test('rejects insecure or malformed configured API addresses', () => {
  const location = { hostname: 'game.example', href: 'https://game.example/' };
  assert.throws(
    () => resolveApiEndpoint('/v1/room', location, 'http://api.example'),
    { apiError: 'invalidConfig' },
  );
  assert.throws(
    () => resolveApiEndpoint('/v1/room', location, 'https://user:pass@api.example'),
    { apiError: 'invalidConfig' },
  );
  assert.equal(
    resolveApiEndpoint(
      '/v1/room',
      { hostname: 'localhost', href: 'http://localhost:8000/' },
      'http://localhost:9000',
    ),
    'http://localhost:9000/v1/room',
  );
});

test('classifies network, timeout, malformed JSON, service, and HTTP failures', () => {
  assert.equal(classifyApiFailure({ error: new TypeError('Failed to fetch') }), 'network');
  assert.equal(classifyApiFailure({ error: Object.assign(new Error(), { name: 'AbortError' }) }), 'timeout');
  assert.equal(classifyApiFailure({ response: new Response('not json'), payload: null }), 'invalidResponse');
  assert.equal(
    classifyApiFailure({ response: new Response('{"error":"full"}', { status: 200 }), payload: { error: 'full' } }),
    'service',
  );
  assert.equal(
    classifyApiFailure({ response: new Response('', { status: 404 }), payload: null }),
    'service',
  );
  assert.equal(classifyApiFailure({ response: new Response('', { status: 503 }), payload: null }), 'server');
});

test('reports invalid response and server failures without consuming their responses', async () => {
  const errors = [];
  const fetch = createApiFetch({
    fetchImpl: async () => new Response('not json'),
    location: pagesLocation,
    onError: (error) => errors.push(error),
  });

  const response = await fetch('/v1/room', { method: 'POST' });
  assert.equal(await response.text(), 'not json');
  assert.equal(errors[0].kind, 'invalidResponse');

  const serviceFetch = createApiFetch({
    fetchImpl: async () => new Response('{"error":"server"}', { status: 503 }),
    location: pagesLocation,
    onError: (error) => errors.push(error),
  });
  await serviceFetch('/v1/rally', { method: 'POST' });
  assert.equal(errors[1].kind, 'server');
  assert.equal(errors[1].status, 503);

  const knownErrorFetch = createApiFetch({
    fetchImpl: async () => new Response('{"error":"full"}', { status: 409 }),
    location: pagesLocation,
    onError: (error) => errors.push(error),
  });
  await knownErrorFetch('/v1/room', { method: 'POST' });
  assert.equal(errors[2].kind, 'service');
  assert.equal(errors[2].code, 'full');

  const unknownErrorFetch = createApiFetch({
    fetchImpl: async () => new Response('{"error":"secret-token-value"}', { status: 409 }),
    location: pagesLocation,
    onError: (error) => errors.push(error),
  });
  await unknownErrorFetch('/v1/room', { method: 'POST' });
  assert.equal(errors[3].code, undefined);
});

test('leaves non-API requests untouched', async () => {
  const request = ['/assets/logo.svg', { method: 'POST' }];
  let actual;
  const fetch = createApiFetch({
    fetchImpl: async (...args) => {
      actual = args;
      return new Response('ok');
    },
    location: pagesLocation,
  });
  await fetch(...request);
  assert.deepEqual(actual, request);
});

test('preserves method, headers, and body when rewriting a Request URL', async () => {
  let actual;
  const fetch = createApiFetch({
    fetchImpl: async (input) => {
      actual = {
        url: input.url,
        method: input.method,
        contentType: input.headers.get('content-type'),
        body: await input.text(),
      };
      return new Response('{}');
    },
    location: pagesLocation,
  });
  const request = new Request('https://gvhd76.github.io/v1/room', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"op":"join"}',
  });

  await fetch(request);
  assert.deepEqual(actual, {
    url: 'https://farar-city-rooms.foggybush33.chatgpt.site/v1/room',
    method: 'POST',
    contentType: 'application/json',
    body: '{"op":"join"}',
  });
});
