# hoststack-xray

Personal single-user VLESS + WebSocket node (xray-core) for HostStack's
buildpack deploy. No framework: HostStack builds from `package.json` and
runs `npm start`; the app listens on the platform-assigned `$PORT`.

## Files

- `package.json` — Node.js app, one dependency (`adm-zip`) to extract xray.
- `start.js` — downloads xray-core at start (into `/tmp`), writes its
  config from environment variables, and runs it.

## Environment variables (set in the HostStack dashboard, not in this repo)

- `UUID` — the VLESS client UUID. Mark as **Secret**.
- `WS_PATH` — the WebSocket path, e.g. `/ws`.
- `PORT` — injected by HostStack; do not set it yourself.

No secrets are stored in this repository.
