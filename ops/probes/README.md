# CSBuddy production probes

Run `node scripts/probe-deployment.mjs 1200 1` from the operator workstation before pushing. Keep this public check running until both releases and worker recovery finish. Interrupt with Ctrl+C for an early summary once the release is complete.

On the VPS, Docker create, start, kill and die events for either application trigger a two-minute sample through local Traefik. The watcher starts at most one window per minute. A new window may overlap a previous one. Each container uses the web image with no app volumes, environment secrets or Docker socket. Only the host watcher and launcher require Docker access. The probe resolves csbuddy.dev to the Docker host gateway and verifies the normal TLS certificate. It covers the origin. Cloudflare can challenge requests from GitHub and the VPS, so the workstation check covers the public edge.

## Install or update on the production host

Review the scripts and units before installing as root. From the repository root, run

```sh
install -d -m755 /opt/csbuddy-probes
install -m644 ops/probes/*.sh scripts/probe-deployment.mjs /opt/csbuddy-probes/
install -m644 ops/probes/*.service /etc/systemd/system/
```

Set `WEB_PREFIX` and `BACKEND_ID` in `/etc/csbuddy-probes.conf`, one assignment per line. Use the two Coolify application IDs from the running container names. Check the IDs after replacing a Coolify application. Confirm that the web image provides Bun and that the Docker host gateway serves HTTPS.

```sh
systemctl daemon-reload
systemctl enable csbuddy-watch.service
systemctl restart csbuddy-watch.service
systemctl start csbuddy-probe@validation.service
journalctl -u 'csbuddy-probe@*' --since '20 minutes ago' -o cat
```

Check for a completed summary with zero failures and workerReady true. A starting worker can return 503 during a deployment. A failed web sample or unhealthy worker at the end fails the unit. Investigate missing summaries with `systemctl status csbuddy-watch` and the journal. To disable new checks, run `systemctl disable --now csbuddy-watch`. Active samples finish independently.
