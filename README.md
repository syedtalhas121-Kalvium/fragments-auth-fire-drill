# Fragments — Hardened Authentication Layer

Fragments is a collaborative storytelling platform with a Node.js/Express API and a React/Vite client. This repository completes the Auth Fire Drill challenge by repairing the six connected weaknesses in the original access layer: token integrity, JWT role claims, backend authorization, frontend role sourcing, session termination, and request-origin protection.

## Project structure

The `server` directory contains the Express API, authentication middleware, role checks, in-memory data store, and security integration tests. The `client` directory contains the React application and its shared Axios client. The complete audit and remediation record is in [`changes.md`](./changes.md).

## Configuration

Copy `server/.env.example` to `server/.env` or export the variables in the server process. `JWT_SECRET` is required and must contain at least 32 characters. `JWT_EXPIRES_IN` defaults to `15m`, `CLIENT_ORIGIN` defaults to `http://localhost:5173`, and `PORT` defaults to `5001`.

```bash
cd server
npm install
export JWT_SECRET="replace-with-a-long-random-secret-at-least-32-characters"
export CLIENT_ORIGIN="http://localhost:5173"
npm start
```

In a second terminal, start the frontend:

```bash
cd client
npm install
npm run dev
```

## Security behavior

The server signs tokens with the environment-backed secret and a bounded expiry. The verified payload contains `userId`, `email`, `role`, and a session-bound CSRF token. Every fragment mutation requires both a valid bearer token and the `X-CSRF-Token` header. The API accepts browser mutations only from the configured trusted origin.

Role enforcement is server-side and does not depend on the UI. Readers cannot mutate fragments. Contributors can submit fragments and edit only their own submissions. Curators can edit and approve fragments. Administrators can perform all mutation operations, including deletion. New submissions remain `pending` until a curator or administrator approves them.

Logout posts the active token to `/api/auth/logout`, which adds it to the in-memory revocation list. Subsequent requests using that token receive `401 Unauthorized`. Because the store is intentionally in memory for this challenge, the revocation list resets when the server restarts.

## Verification

Run the backend security checks:

```bash
cd server
npm run test:security
```

The integration suite verifies JWT role and expiry claims, reader denial, contributor ownership, curator approval, administrator-only deletion, CSRF rejection, untrusted-origin rejection, and replay rejection after logout. Build the frontend with:

```bash
cd client
npm run build
```

> The frontend derives its displayed role by decoding the JWT. This improves consistency between the UI and server-issued claims, but the backend remains the actual security boundary.
