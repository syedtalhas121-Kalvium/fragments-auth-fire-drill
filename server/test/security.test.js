const assert = require('assert/strict');
const { spawn } = require('child_process');
const path = require('path');

const root = path.resolve(__dirname, '..');
const port = 5101;
const baseUrl = `http://127.0.0.1:${port}/api`;
const secret = 'test-secret-that-is-longer-than-thirty-two-characters';

const decodePayload = (token) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));

const request = async (pathName, options = {}) => {
  const response = await fetch(`${baseUrl}${pathName}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
  };
};

const authHeaders = (session, csrf = true, extra = {}) => ({
  Authorization: `Bearer ${session.token}`,
  ...(csrf ? { 'X-CSRF-Token': session.csrfToken } : {}),
  ...extra,
});

const startServer = () => new Promise((resolve, reject) => {
  const server = spawn(process.execPath, ['index.js'], {
    cwd: root,
    env: {
      ...process.env,
      JWT_SECRET: secret,
      JWT_EXPIRES_IN: '15m',
      CLIENT_ORIGIN: 'http://localhost:5173',
      PORT: String(port),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let output = '';
  const onData = (chunk) => {
    output += chunk.toString();
    if (output.includes('Server running')) {
      server.stdout.off('data', onData);
      resolve(server);
    }
  };
  server.stdout.on('data', onData);
  server.stderr.on('data', (chunk) => { output += chunk.toString(); });
  server.once('error', reject);
  server.once('exit', (code) => {
    if (code && !output.includes('Server running')) reject(new Error(output));
  });
});

const run = async () => {
  const server = await startServer();
  try {
    const signup = async (role, suffix) => {
      const response = await request('/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ email: `${role}-${suffix}@example.com`, password: 'password123', role }),
      });
      assert.equal(response.status, 201);
      return response.body;
    };

    const reader = await signup('reader', 'security');
    const contributor = await signup('contributor', 'security');
    const otherContributor = await signup('contributor', 'other');
    const curator = await signup('curator', 'security');
    const admin = await signup('admin', 'security');

    const payload = decodePayload(contributor.token);
    assert.equal(payload.role, 'contributor');
    assert.equal(payload.userId, contributor.user.id);
    assert.ok(payload.exp > Math.floor(Date.now() / 1000));
    assert.equal(payload.csrfToken, contributor.csrfToken);

    let response = await request('/fragments', {
      method: 'POST',
      headers: authHeaders(reader),
      body: JSON.stringify({ content: 'Reader must not submit' }),
    });
    assert.equal(response.status, 403);

    response = await request('/fragments', {
      method: 'POST',
      headers: authHeaders(contributor),
      body: JSON.stringify({ content: 'A contributor submission' }),
    });
    assert.equal(response.status, 201);
    assert.equal(response.body.status, 'pending');
    const contributorFragmentId = response.body.id;

    response = await request(`/fragments/${contributorFragmentId}`, {
      method: 'PUT',
      headers: authHeaders(otherContributor),
      body: JSON.stringify({ content: 'Ownership bypass' }),
    });
    assert.equal(response.status, 403);

    response = await request(`/fragments/${contributorFragmentId}`, {
      method: 'PUT',
      headers: authHeaders(contributor),
      body: JSON.stringify({ content: 'Contributor edit' }),
    });
    assert.equal(response.status, 200);

    response = await request(`/fragments/${contributorFragmentId}/approve`, {
      method: 'POST',
      headers: authHeaders(contributor),
    });
    assert.equal(response.status, 403);

    response = await request(`/fragments/${contributorFragmentId}/approve`, {
      method: 'POST',
      headers: authHeaders(curator),
    });
    assert.equal(response.status, 200);
    assert.equal(response.body.status, 'published');

    response = await request(`/fragments/${contributorFragmentId}`, {
      method: 'DELETE',
      headers: authHeaders(contributor),
    });
    assert.equal(response.status, 403);

    response = await request(`/fragments/${contributorFragmentId}`, {
      method: 'DELETE',
      headers: authHeaders(admin),
    });
    assert.equal(response.status, 200);

    response = await request('/fragments', {
      method: 'POST',
      headers: authHeaders(contributor, false),
      body: JSON.stringify({ content: 'Missing CSRF header' }),
    });
    assert.equal(response.status, 403);

    response = await request('/fragments', {
      method: 'POST',
      headers: authHeaders(contributor, true, { Origin: 'https://evil.example.com' }),
      body: JSON.stringify({ content: 'Untrusted origin' }),
    });
    assert.equal(response.status, 403);

    response = await request('/auth/logout', {
      method: 'POST',
      headers: authHeaders(contributor),
    });
    assert.equal(response.status, 204);

    response = await request('/fragments', {
      method: 'POST',
      headers: authHeaders(contributor),
      body: JSON.stringify({ content: 'Revoked token replay' }),
    });
    assert.equal(response.status, 401);

    console.log('Security integration checks passed.');
  } finally {
    server.kill('SIGTERM');
  }
};

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
