# 15-minute inactivity logout

- All authenticated client, admin, and owner dashboards expire after 15 minutes **without user interaction**.
- Server: `Backend/index.js` configures session cookie `maxAge=900000`, rolling cookies, and MongoDB TTL=900 seconds. `Backend/src/middleware/sessionInactivity.js` rejects authenticated requests after 15 minutes without a user-activity heartbeat; background API polling does not reset this timestamp.
- Client: `frontend/src/SessionIdleGuard.jsx` watches click/touch/keyboard/scroll activity, shares a non-sensitive activity timestamp across tabs, and logs out/navigates to login after 15 minutes idle. Active clients send a throttled authenticated `POST /api/auth/activity` to keep the server timestamp fresh.
- Signup and login initialize activity timestamps. The login form displays an expiration message when redirected.
- Restart backend and frontend after applying the patch. Previously issued sessions will start their inactivity clock on their first authenticated request after deployment.
- Test: sign in, stay idle for 15 minutes, verify redirect and subsequent `/api/auth/me` returns 401; also verify a short user interaction every few minutes prevents expiration.
- This relies on client-generated activity signals. This is suitable for idle sessions but should complement other security controls such as HTTPS, session regeneration at login, CSRF protection and session revocation policies for financial data.
