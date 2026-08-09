# Apex Tradovate Read-Only Probe Implementation Plan

Status: Historical

**Canonical documentation:** [Tradovate Read-Only Probe](../components/tradovate-readonly-probe.md)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local diagnostic tool that attempts one official Tradovate demo authentication with an Apex simulation ID/PW and, only if successful, reads account, balance, position, order, and fill data without exposing any trading operation.

**Architecture:** A deny-by-default request policy sits in front of the only HTTP client. The policy permits one authentication POST and six exact GET endpoints on `demo.tradovateapi.com`; every other method, path, host, query, redirect, retry, and WebSocket is rejected before network access. Credentials stay in an ignored local file, while the probe reports only masked identifiers, field names, counts, and sanitized errors.

**Tech Stack:** Node.js 18.20.8, ECMAScript modules, built-in `fetch`, built-in `node:test`, built-in `assert`, no third-party packages.

## Global Constraints

- The only API base URL is exactly `https://demo.tradovateapi.com/v1`.
- The only POST is `/auth/accesstokenrequest`, used once per process run.
- The only GET paths are `/auth/me`, `/account/list`, `/cashBalance/list`, `/position/list`, `/order/list`, and `/fill/list`.
- No order creation, modification, cancellation, liquidation, account reset, balance mutation, risk mutation, WebSocket, scraping, or private endpoint is allowed.
- No automatic retry, redirect following, CAPTCHA solving, penalty-ticket retry, or 429 retry is allowed.
- Passwords, access tokens, raw authentication payloads, raw account records, and complete account identifiers must never be logged or saved.
- Unit tests must pass before the first real credentialed request.

---

## File Map

- `package.json`: ESM configuration and `test`/`probe` scripts.
- `.gitignore`: excludes local credentials and generated reports.
- `secrets/apex.env.example`: committed two-key credential template with empty values.
- `secrets/apex.env`: ignored local credential file created only on the workstation.
- `src/credentials.mjs`: parses and validates the two credential values without logging them.
- `src/read-only-policy.mjs`: owns the exact host/method/path allowlist and deny-by-default exception.
- `src/tradovate-client.mjs`: performs non-retrying, non-redirecting requests through the policy.
- `src/sanitize.mjs`: masks identifiers and creates value-free data summaries and safe errors.
- `src/probe.mjs`: authenticates once and runs the six approved reads sequentially.
- `src/cli-runner.mjs`: joins credential loading, probe execution, safe output, and exit codes.
- `src/cli.mjs`: production entry point with the local credential path.
- `test/credentials.test.mjs`: credential parser and validation tests.
- `test/read-only-policy.test.mjs`: allowlist and trading-operation denial tests.
- `test/tradovate-client.test.mjs`: request count, redirect, rate-limit, and secret-handling tests.
- `test/probe.test.mjs`: single-auth, six-read, partial-denial, masking, and no-token-output tests.
- `test/cli-runner.test.mjs`: safe console output and exit-code tests.
- `README.md`: exact safe setup and one-shot execution instructions.

---

### Task 1: Project Foundation and Credential Loader

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `secrets/apex.env.example`
- Create: `src/credentials.mjs`
- Test: `test/credentials.test.mjs`

**Interfaces:**
- Consumes: UTF-8 text with exactly `APEX_USERNAME` and `APEX_PASSWORD` assignments.
- Produces: `parseCredentials(text): { username: string, password: string }` and `loadCredentials(filePath): Promise<{ username: string, password: string }>`.

- [ ] **Step 1: Create the ESM package and secret exclusions**

```json
{
  "name": "prop-analysis",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "engines": { "node": ">=18.20.0 <19" },
  "scripts": {
    "test": "node --test",
    "probe": "node src/cli.mjs"
  }
}
```

```gitignore
secrets/*.env
reports/
```

```dotenv
APEX_USERNAME=
APEX_PASSWORD=
```

- [ ] **Step 2: Write the failing credential tests**

```js
// test/credentials.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCredentials } from '../src/credentials.mjs';

test('parses values and preserves equals signs inside the password', () => {
  assert.deepEqual(
    parseCredentials('APEX_USERNAME=user123\nAPEX_PASSWORD=a=b=c\n'),
    { username: 'user123', password: 'a=b=c' },
  );
});

test('rejects empty or missing credentials', () => {
  assert.throws(
    () => parseCredentials('APEX_USERNAME=\nAPEX_PASSWORD=\n'),
    /Both APEX_USERNAME and APEX_PASSWORD are required/,
  );
});
```

- [ ] **Step 3: Run the credential tests and verify the expected failure**

Run: `node --test test/credentials.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `src/credentials.mjs`.

- [ ] **Step 4: Implement the minimal credential parser and loader**

```js
// src/credentials.mjs
import { readFile } from 'node:fs/promises';

export function parseCredentials(text) {
  const values = new Map();
  for (const rawLine of text.split(/\r?\n/)) {
    if (!rawLine || rawLine.trimStart().startsWith('#')) continue;
    const separator = rawLine.indexOf('=');
    if (separator < 1) continue;
    const key = rawLine.slice(0, separator).trim();
    const value = rawLine.slice(separator + 1);
    values.set(key, value);
  }

  const username = values.get('APEX_USERNAME') ?? '';
  const password = values.get('APEX_PASSWORD') ?? '';
  if (!username || !password) {
    throw new Error('Both APEX_USERNAME and APEX_PASSWORD are required');
  }
  return { username, password };
}

export async function loadCredentials(filePath) {
  return parseCredentials(await readFile(filePath, 'utf8'));
}
```

- [ ] **Step 5: Run the credential tests and full test command**

Run: `node --test test/credentials.test.mjs`

Expected: 2 tests PASS.

Run: `npm test`

Expected: 2 tests PASS.

- [ ] **Step 6: Commit the foundation**

```powershell
git add package.json .gitignore secrets/apex.env.example src/credentials.mjs test/credentials.test.mjs
git commit -m "test: add local credential loader"
```

---

### Task 2: Deny-by-Default Read-Only Policy

**Files:**
- Create: `src/read-only-policy.mjs`
- Test: `test/read-only-policy.test.mjs`

**Interfaces:**
- Consumes: uppercase or lowercase HTTP method plus a full URL string.
- Produces: `assertAllowedRequest(method, inputUrl): URL`, `ReadOnlyViolation`, `DEMO_BASE_URL`, and immutable `ALLOWED_REQUESTS`.

- [ ] **Step 1: Write failing tests for the exact allowlist and forbidden trading operations**

```js
// test/read-only-policy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_REQUESTS,
  ReadOnlyViolation,
  assertAllowedRequest,
} from '../src/read-only-policy.mjs';

test('contains exactly one auth POST and six GET reads', () => {
  assert.deepEqual([...ALLOWED_REQUESTS], [
    'POST /v1/auth/accesstokenrequest',
    'GET /v1/auth/me',
    'GET /v1/account/list',
    'GET /v1/cashBalance/list',
    'GET /v1/position/list',
    'GET /v1/order/list',
    'GET /v1/fill/list',
  ]);
});

for (const path of [
  '/v1/order/placeorder',
  '/v1/order/modifyorder',
  '/v1/order/cancelorder',
  '/v1/order/liquidateposition',
]) {
  test(`blocks trading endpoint ${path}`, () => {
    assert.throws(
      () => assertAllowedRequest('POST', `https://demo.tradovateapi.com${path}`),
      ReadOnlyViolation,
    );
  });
}

test('blocks live host, query strings, and unlisted POST requests', () => {
  const rejected = [
    ['GET', 'https://live.tradovateapi.com/v1/account/list'],
    ['GET', 'https://demo.tradovateapi.com/v1/account/list?x=1'],
    ['POST', 'https://demo.tradovateapi.com/v1/account/list'],
  ];
  for (const [method, url] of rejected) {
    assert.throws(() => assertAllowedRequest(method, url), ReadOnlyViolation);
  }
});
```

- [ ] **Step 2: Run the policy tests and verify the expected failure**

Run: `node --test test/read-only-policy.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `src/read-only-policy.mjs`.

- [ ] **Step 3: Implement the immutable allowlist and validation**

```js
// src/read-only-policy.mjs
export const DEMO_BASE_URL = 'https://demo.tradovateapi.com/v1';

export const ALLOWED_REQUESTS = Object.freeze([
  'POST /v1/auth/accesstokenrequest',
  'GET /v1/auth/me',
  'GET /v1/account/list',
  'GET /v1/cashBalance/list',
  'GET /v1/position/list',
  'GET /v1/order/list',
  'GET /v1/fill/list',
]);

export class ReadOnlyViolation extends Error {
  constructor(message) {
    super(message);
    this.name = 'ReadOnlyViolation';
    this.code = 'READ_ONLY_VIOLATION';
  }
}

export function assertAllowedRequest(method, inputUrl) {
  const normalizedMethod = String(method).toUpperCase();
  const url = new URL(inputUrl);
  const key = `${normalizedMethod} ${url.pathname}`;
  if (
    url.protocol !== 'https:' ||
    url.hostname !== 'demo.tradovateapi.com' ||
    url.port !== '' ||
    url.search !== '' ||
    url.hash !== '' ||
    !ALLOWED_REQUESTS.includes(key)
  ) {
    throw new ReadOnlyViolation(`Blocked request: ${key}`);
  }
  return url;
}
```

- [ ] **Step 4: Run policy and full test suites**

Run: `node --test test/read-only-policy.test.mjs`

Expected: all policy tests PASS.

Run: `npm test`

Expected: all tests PASS.

- [ ] **Step 5: Commit the read-only policy**

```powershell
git add src/read-only-policy.mjs test/read-only-policy.test.mjs
git commit -m "feat: enforce read-only Tradovate allowlist"
```

---

### Task 3: Non-Retrying Tradovate Client

**Files:**
- Create: `src/tradovate-client.mjs`
- Test: `test/tradovate-client.test.mjs`

**Interfaces:**
- Consumes: `fetchImpl`, `{ username, password }`, and bearer token strings.
- Produces: `createTradovateClient({ fetchImpl?, baseUrl? }): { authenticate(credentials), get(path, token) }` and `ProbeError` with stable `code` and optional `status`.

- [ ] **Step 1: Write failing client tests for one-shot auth and safe transport behavior**

```js
// test/tradovate-client.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTradovateClient, ProbeError } from '../src/tradovate-client.mjs';

function response(status, payload, headers = {}) {
  return new Response(JSON.stringify(payload), { status, headers });
}

test('authenticates once without cid/sec and never follows redirects', async () => {
  const calls = [];
  const client = createTradovateClient({
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return response(200, { accessToken: 'token-value', userId: 7, name: 'apex-user' });
    },
  });

  const result = await client.authenticate({ username: 'apex-user', password: 'secret' });
  assert.equal(result.accessToken, 'token-value');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.redirect, 'manual');
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    name: 'apex-user',
    password: 'secret',
    appId: 'PropAnalysisReadOnlyProbe',
    appVersion: '0.1.0',
  });
});

test('does not retry 429, penalty tickets, or redirects', async () => {
  for (const fakeResponse of [
    response(429, {}),
    response(200, { 'p-ticket': 'opaque', 'p-time': 15 }),
    response(302, {}, { location: 'https://example.com' }),
  ]) {
    let calls = 0;
    const client = createTradovateClient({
      fetchImpl: async () => { calls += 1; return fakeResponse; },
    });
    await assert.rejects(
      client.authenticate({ username: 'u', password: 'p' }),
      ProbeError,
    );
    assert.equal(calls, 1);
  }
});
```

- [ ] **Step 2: Run client tests and verify the expected failure**

Run: `node --test test/tradovate-client.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `src/tradovate-client.mjs`.

- [ ] **Step 3: Implement the guarded client without retry or redirect support**

```js
// src/tradovate-client.mjs
import { assertAllowedRequest, DEMO_BASE_URL } from './read-only-policy.mjs';

export class ProbeError extends Error {
  constructor(code, message, status) {
    super(message);
    this.name = 'ProbeError';
    this.code = code;
    if (status !== undefined) this.status = status;
  }
}

async function parseBody(response) {
  const text = await response.text();
  if (!text) return {};
  try { return JSON.parse(text); }
  catch { throw new ProbeError('INVALID_JSON', 'Tradovate returned invalid JSON', response.status); }
}

export function createTradovateClient({
  fetchImpl = globalThis.fetch,
  baseUrl = DEMO_BASE_URL,
} = {}) {
  async function request(method, path, { body, token } = {}) {
    const url = `${baseUrl}${path}`;
    assertAllowedRequest(method, url);
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetchImpl(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'manual',
    });
    if (response.status >= 300 && response.status < 400) {
      throw new ProbeError('REDIRECT_BLOCKED', 'Unexpected redirect blocked', response.status);
    }
    const payload = await parseBody(response);
    if (response.status === 429) {
      throw new ProbeError('RATE_LIMITED', 'Rate limit response; no retry performed', 429);
    }
    if (payload['p-ticket'] || payload['p-captcha']) {
      throw new ProbeError('PENALTY_BLOCKED', 'Penalty or CAPTCHA response; no retry performed', response.status);
    }
    if (!response.ok) {
      throw new ProbeError('HTTP_ERROR', `Tradovate request failed with ${response.status}`, response.status);
    }
    if (payload.errorText) {
      throw new ProbeError('API_ERROR', String(payload.errorText), response.status);
    }
    return payload;
  }

  return Object.freeze({
    async authenticate({ username, password }) {
      const payload = await request('POST', '/auth/accesstokenrequest', {
        body: {
          name: username,
          password,
          appId: 'PropAnalysisReadOnlyProbe',
          appVersion: '0.1.0',
        },
      });
      if (!payload.accessToken) {
        throw new ProbeError('NO_ACCESS_TOKEN', 'Authentication returned no access token', 200);
      }
      return payload;
    },
    get(path, token) {
      return request('GET', path, { token });
    },
  });
}
```

- [ ] **Step 4: Run client and full test suites**

Run: `node --test test/tradovate-client.test.mjs`

Expected: all client tests PASS.

Run: `npm test`

Expected: all tests PASS.

- [ ] **Step 5: Commit the guarded client**

```powershell
git add src/tradovate-client.mjs test/tradovate-client.test.mjs
git commit -m "feat: add non-retrying Tradovate client"
```

---

### Task 4: Sanitized Read Probe

**Files:**
- Create: `src/sanitize.mjs`
- Create: `src/probe.mjs`
- Test: `test/probe.test.mjs`

**Interfaces:**
- Consumes: client with `authenticate(credentials)` and `get(path, token)`, plus credentials.
- Produces: `runProbe({ client, credentials }): Promise<ProbeReport>`, `maskIdentifier(value)`, `summarizePayload(payload)`, and `safeError(error, secrets)`.

- [ ] **Step 1: Write failing probe tests for single auth, six reads, partial denial, and secret removal**

```js
// test/probe.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { runProbe } from '../src/probe.mjs';

test('authenticates once, performs six reads, and emits no token or raw password', async () => {
  let authCalls = 0;
  const paths = [];
  const client = {
    async authenticate() {
      authCalls += 1;
      return { accessToken: 'sensitive-token', userId: 123456, name: 'apex-user' };
    },
    async get(path, token) {
      assert.equal(token, 'sensitive-token');
      paths.push(path);
      return path === '/account/list'
        ? [{ id: 998877, name: 'APEX-ACCOUNT', active: true }]
        : [];
    },
  };

  const report = await runProbe({
    client,
    credentials: { username: 'apex-user', password: 'raw-password' },
  });
  assert.equal(authCalls, 1);
  assert.equal(paths.length, 6);
  assert.equal(report.reads.account.count, 1);
  const output = JSON.stringify(report);
  assert.doesNotMatch(output, /sensitive-token|raw-password|APEX-ACCOUNT|998877/);
});

test('continues after an individual 401 or 403 read denial', async () => {
  let index = 0;
  const client = {
    async authenticate() { return { accessToken: 'token', userId: 1, name: 'u' }; },
    async get() {
      index += 1;
      if (index === 2) throw Object.assign(new Error('denied'), { code: 'HTTP_ERROR', status: 403 });
      return [];
    },
  };
  const report = await runProbe({ client, credentials: { username: 'u', password: 'p' } });
  assert.equal(Object.values(report.reads).filter((item) => item.status === 'denied').length, 1);
  assert.equal(Object.keys(report.reads).length, 6);
});
```

- [ ] **Step 2: Run probe tests and verify the expected failure**

Run: `node --test test/probe.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `src/probe.mjs`.

- [ ] **Step 3: Implement value-free summaries and the six-read sequence**

```js
// src/sanitize.mjs
export function maskIdentifier(value) {
  const text = String(value ?? '');
  if (text.length <= 2) return '*'.repeat(text.length || 1);
  return `${text[0]}${'*'.repeat(Math.min(text.length - 2, 6))}${text.at(-1)}`;
}

export function summarizePayload(payload) {
  const records = Array.isArray(payload) ? payload : [payload];
  const fields = new Set();
  for (const record of records.slice(0, 20)) {
    if (record && typeof record === 'object') {
      for (const key of Object.keys(record)) fields.add(key);
    }
  }
  return { count: Array.isArray(payload) ? payload.length : records.filter(Boolean).length, fields: [...fields].sort() };
}

export function safeError(error, secrets = []) {
  let message = String(error?.message ?? 'Unknown error');
  for (const secret of secrets.filter(Boolean)) message = message.split(secret).join('[REDACTED]');
  return { code: error?.code ?? 'UNKNOWN_ERROR', status: error?.status, message };
}
```

```js
// src/probe.mjs
import { maskIdentifier, safeError, summarizePayload } from './sanitize.mjs';

const READS = Object.freeze([
  ['me', '/auth/me'],
  ['account', '/account/list'],
  ['cashBalance', '/cashBalance/list'],
  ['position', '/position/list'],
  ['order', '/order/list'],
  ['fill', '/fill/list'],
]);

export async function runProbe({ client, credentials }) {
  const auth = await client.authenticate(credentials);
  const report = {
    environment: 'demo',
    authentication: {
      status: 'success',
      userId: maskIdentifier(auth.userId),
      name: maskIdentifier(auth.name),
      fields: Object.keys(auth).filter((key) => key !== 'accessToken').sort(),
    },
    reads: {},
  };

  for (const [name, path] of READS) {
    try {
      report.reads[name] = { status: 'success', ...summarizePayload(await client.get(path, auth.accessToken)) };
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        report.reads[name] = { status: 'denied', error: safeError(error) };
        continue;
      }
      throw error;
    }
  }
  return report;
}
```

- [ ] **Step 4: Run probe and full test suites**

Run: `node --test test/probe.test.mjs`

Expected: both probe tests PASS.

Run: `npm test`

Expected: all tests PASS.

- [ ] **Step 5: Commit the sanitized probe**

```powershell
git add src/sanitize.mjs src/probe.mjs test/probe.test.mjs
git commit -m "feat: summarize Tradovate reads safely"
```

---

### Task 5: Safe CLI and Operator Instructions

**Files:**
- Create: `src/cli-runner.mjs`
- Create: `src/cli.mjs`
- Create: `README.md`
- Test: `test/cli-runner.test.mjs`

**Interfaces:**
- Consumes: local credential path, client, and output functions.
- Produces: `runCli({ credentialsPath, client, writeOut, writeErr }): Promise<number>`; exit `0` on completed reads, `2` on blocked/failed authentication, and `3` on other safe failures.

- [ ] **Step 1: Write failing CLI tests that prohibit secret output**

```js
// test/cli-runner.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { runCli } from '../src/cli-runner.mjs';

test('writes only sanitized JSON on success', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'prop-probe-'));
  const file = join(dir, 'apex.env');
  await writeFile(file, 'APEX_USERNAME=user\nAPEX_PASSWORD=secret\n', 'utf8');
  const output = [];
  const client = {
    async authenticate() { return { accessToken: 'token', userId: 123, name: 'user' }; },
    async get() { return []; },
  };
  const code = await runCli({
    credentialsPath: file,
    client,
    writeOut: (line) => output.push(line),
    writeErr: (line) => output.push(line),
  });
  assert.equal(code, 0);
  assert.doesNotMatch(output.join('\n'), /secret|token/);
});

test('redacts credentials from authentication errors and returns 2', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'prop-probe-'));
  const file = join(dir, 'apex.env');
  await writeFile(file, 'APEX_USERNAME=user\nAPEX_PASSWORD=secret\n', 'utf8');
  const output = [];
  const client = {
    async authenticate() { throw Object.assign(new Error('bad secret'), { code: 'API_ERROR', status: 200 }); },
  };
  const code = await runCli({
    credentialsPath: file,
    client,
    writeOut: (line) => output.push(line),
    writeErr: (line) => output.push(line),
  });
  assert.equal(code, 2);
  assert.doesNotMatch(output.join('\n'), /secret/);
  assert.match(output.join('\n'), /\[REDACTED\]/);
});
```

- [ ] **Step 2: Run CLI tests and verify the expected failure**

Run: `node --test test/cli-runner.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `src/cli-runner.mjs`.

- [ ] **Step 3: Implement the safe CLI runner and entry point**

```js
// src/cli-runner.mjs
import { loadCredentials } from './credentials.mjs';
import { runProbe } from './probe.mjs';
import { safeError } from './sanitize.mjs';

export async function runCli({ credentialsPath, client, writeOut, writeErr }) {
  let credentials;
  try {
    credentials = await loadCredentials(credentialsPath);
    writeOut(JSON.stringify(await runProbe({ client, credentials }), null, 2));
    return 0;
  } catch (error) {
    const secrets = credentials ? [credentials.username, credentials.password] : [];
    writeErr(JSON.stringify({ status: 'failed', error: safeError(error, secrets) }, null, 2));
    return ['API_ERROR', 'NO_ACCESS_TOKEN', 'RATE_LIMITED', 'PENALTY_BLOCKED'].includes(error?.code) ? 2 : 3;
  }
}
```

```js
// src/cli.mjs
import { createTradovateClient } from './tradovate-client.mjs';
import { runCli } from './cli-runner.mjs';

const exitCode = await runCli({
  credentialsPath: new URL('../secrets/apex.env', import.meta.url),
  client: createTradovateClient(),
  writeOut: (line) => process.stdout.write(`${line}\n`),
  writeErr: (line) => process.stderr.write(`${line}\n`),
});
process.exitCode = exitCode;
```

- [ ] **Step 4: Write the exact operator workflow**

```markdown
# Prop Analysis

Read-only connectivity probe for an Apex Tradovate simulation account.

## Safety boundary

The client permits one authentication POST and six exact GET endpoints on the Tradovate demo host. It contains no trading, modification, cancellation, liquidation, reset, live-host, redirect, retry, or WebSocket path.

## Prepare

1. Run `npm test` and require all tests to pass.
2. Copy `secrets/apex.env.example` to `secrets/apex.env`.
3. Open `secrets/apex.env` locally and enter the Apex Tradovate username and password after the equals signs.
4. Never paste the credential file into chat or commit it.

## One-shot probe

Run `npm run probe` once. Do not rerun after an authentication, rate-limit, penalty-ticket, or CAPTCHA failure. The output contains only masked identifiers, available field names, record counts, and sanitized errors.
```

- [ ] **Step 5: Run CLI and full test suites**

Run: `node --test test/cli-runner.test.mjs`

Expected: both CLI tests PASS.

Run: `npm test`

Expected: all tests PASS and no network calls occur.

- [ ] **Step 6: Commit the CLI and instructions**

```powershell
git add src/cli-runner.mjs src/cli.mjs test/cli-runner.test.mjs README.md
git commit -m "feat: add safe read-only probe CLI"
```

---

### Task 6: Safety Audit and One-Shot Apex Integration Test

**Files:**
- Create locally, never commit: `secrets/apex.env`
- Verify only: all committed source and test files

**Interfaces:**
- Consumes: the completed CLI and user-entered local credentials.
- Produces: one sanitized terminal report that establishes either read access or an official API entitlement block.

- [ ] **Step 1: Run the complete automated safety suite**

Run: `npm test`

Expected: all tests PASS; no network calls occur.

- [ ] **Step 2: Statistically confirm no trading or live-host strings exist in production source**

Run: `rg -n -i "placeorder|modifyorder|cancelorder|liquidateposition|resetdemoaccountstate|live\.tradovateapi\.com|websocket" src`

Expected: no matches and exit code 1 from `rg` because the source contains none of the forbidden strings.

- [ ] **Step 3: Create and verify the ignored local credential file**

Run: `Copy-Item -LiteralPath 'secrets/apex.env.example' -Destination 'secrets/apex.env'`

Run: `git check-ignore -v secrets/apex.env`

Expected: `.gitignore` reports `secrets/*.env` as the matching rule.

- [ ] **Step 4: Pause for the user to enter credentials locally**

The user opens `secrets/apex.env`, enters both values after the equals signs, saves it, and confirms completion without sharing the values in chat.

- [ ] **Step 5: Run exactly one credentialed probe**

Run: `npm run probe`

Expected outcome A: exit code 0 with masked authentication data and six read summaries.

Expected outcome B: exit code 2 with a sanitized API entitlement/authentication error and no retry.

If the process encounters network sandboxing before the HTTP request reaches Tradovate, request permission for this exact `npm run probe` command and run it only once after approval. Do not retry any response returned by Tradovate itself.

- [ ] **Step 6: Inspect the report for safety and state the feasibility result**

Confirm that the output contains no password, access token, raw account name, raw account ID, order values, position values, or fill values. Report only:

```text
Authentication: success or blocked
Accessible account record count: integer or unavailable
Readable datasets: names only
Denied datasets: names only
Conclusion: ID/PW-only official access works, or API/partner entitlement is required
```

- [ ] **Step 7: Verify no secret was staged and commit only documentation adjustments if any**

Run: `git status --short`

Expected: `secrets/apex.env` does not appear because it is ignored. Do not add or commit the file.

If README clarification was necessary after the probe:

```powershell
git add README.md
git commit -m "docs: clarify Apex probe result"
```
