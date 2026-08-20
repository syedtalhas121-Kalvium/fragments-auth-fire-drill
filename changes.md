# Auth Fire Drill — Investigation and Changes

## Audit completed before remediation

The starter implementation was audited before changes were made. The six failures form one connected access-control chain: token integrity determines whether the server can trust identity data; the token payload determines whether authorization middleware has a role to evaluate; route enforcement depends on that role; the frontend must not treat client-editable storage as an authority; logout must revoke the still-valid credential; and mutation requests must be rejected when they originate from an untrusted site.

| Checkpoint | Evidence in the starter | Risk |
| --- | --- | --- |
| A1 — Token integrity | `server/auth/jwt.js` used the literal `fragments-secret-key`, and `jwt.sign()` did not set `expiresIn`. | Anyone with source access could forge tokens, and stolen tokens never expired. |
| A2 — Token payload | Signup and login signed only `{ userId }`. | `req.user.role` was undefined, so role middleware could not enforce policy. |
| A3 — Route enforcement | Fragment mutation routes used `auth` without applying `roleCheck`. | Any authenticated user could create, edit, approve, or delete fragments. |
| A4 — Frontend role source | `client/src/context/AuthContext.jsx` read and wrote a separate `localStorage.role` value. | A user could edit the value in DevTools and obtain misleading privileged UI. |
| A5 — Session and origin controls | Logout only removed browser storage; the server had no revocation check. CORS allowed `*`, and there was no CSRF header/origin validation. | Copied tokens remained replayable, and arbitrary sites could attempt state-changing requests. |

## Fixes applied

1. **Token integrity:** JWT signing now requires `JWT_SECRET` from the environment, validates that the secret is present at startup/module load, and issues tokens with a bounded `JWT_EXPIRES_IN` lifetime (default: 15 minutes). Verification restricts tokens to the expected algorithm.
2. **Complete token payload:** Signup and login now include the server-issued `role` in the JWT payload. The authentication middleware attaches the verified payload to `req.user`.
3. **Backend authorization:** A reusable role middleware is applied to every mutation route. Contributors can create fragments and edit only their own fragments; Curators can edit and approve; Admins can perform all mutation operations, including deletion. New fragments are submitted as `pending` for review.
4. **Frontend role source:** The client no longer persists a role value in localStorage. It decodes the signed token payload with `jwt-decode` and uses that verified payload for UI state. The UI is only a convenience; the backend remains authoritative.
5. **Server-side logout:** Logout sends the current bearer token to the server, where its token identifier is added to an in-memory blacklist until the token's expiry. The authentication middleware rejects blacklisted tokens.
6. **CSRF and origin protection:** Mutation requests require the custom `X-CSRF-Token` header. The server issues a CSRF token on signup/login, accepts only the configured trusted origin, and rejects missing or invalid mutation headers before a route handler runs.

## Verification record

Automated API and client build checks are recorded below after implementation. The checks cover token role and expiry claims, role-based status codes, contributor ownership, logout replay rejection, trusted-origin enforcement, CSRF rejection, and the production client build.

- [x] Server syntax and startup check — verified startup with a configured secret and verified fail-fast behavior when `JWT_SECRET` is missing.
- [x] Authentication and authorization integration checks — `npm run test:security` passed.
- [x] CSRF and logout replay checks — the integration suite confirmed `403` for missing CSRF/untrusted origins and `401` after token revocation.
- [x] Frontend production build — `npm run build` passed.
