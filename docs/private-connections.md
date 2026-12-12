# Private Connections

Choose **Private** to keep provider credentials and filtering rules on a computer you control. A laptop is enough. The app needs to be running and online to deliver. Hosted continues running while your computer is off. Switching modes requires creating a separate connection. If you previously used Hosted, delete that connection after testing the new one and rotate the provider token to remove trust in the old copy.

## Build and start

For Linux x64, the main branch CI publishes a build for 14 days after both checks pass. Download the csbuddy-connections-linux-x64 artifact from the chosen run. Extract it and run `gh attestation verify csbuddy-connections --repo sametcn99/computer-science-resources` before making it executable. Confirm the source commit matches the one you trust. Use the verified binary as `app` in the examples.

To build it yourself, review the source and lockfile at a trusted Git commit. Build on the computer that will run the app with the Bun version in package.json. Keep the recovery file and all generated files outside the repository.

```sh
bun install --frozen-lockfile
bun run build:connections
app=.cache/private/csbuddy-connections
"$app" init "$HOME/.csbuddy-recovery"
"$app" serve "$HOME/.csbuddy-recovery"
```

1. Save an offline copy of the recovery file on separate protected storage. It gives complete access to this vault. CSBuddy cannot reset it.
2. Visit [the local manager](http://127.0.0.1:4325). Provide the temporary session code from `~/.csbuddy-private/access`. The code changes on restart. **Lock** clears this tab. Stop the process to invalidate the code for all tabs.
3. Create a personal feed or webhook. Enter provider credentials only here. Verify the receiving destination. Only transfer reviewed, public recipe settings from the website.
4. Local feed URLs use port 4326. Use a reader on this machine. Keep ports 4325 and 4326 off public networks. To use Docker, build with `docker build -f connections/Dockerfile -t csbuddy-private .`, mount a writable persistent directory at `/data` and the recovery file read-only at `/run/secrets/recovery` for the bun user. Publish both ports to 127.0.0.1 only and isolate the container network.

Choose **Filters → Article selection** to use [Most Read](rss-connections.md#most-read), or import a shared Most Read recipe. The app downloads public ranking pages for the requested period and refreshes active periods every minute. The origin sees the period and page offset. Topic, source and keyword filters stay on the device. When rankings are unavailable, deliveries wait and expired feed snapshots return HTTP 503.

The default state directory is `~/.csbuddy-private`. Set `PRIVATE_STORAGE` to use another directory. Run one process per directory. Use filesystem permissions and full-disk encryption. Malware or a privileged user on this machine can read unlocked data. The local app downloads the public RSS stream and contacts the configured providers. Those providers receive their own messages and credentials. Keep secrets out of names, templates and public filters.

## Recovery and optional sync

Stop the app before backup or restore. The encrypted export includes settings and destination credentials. It excludes pending deliveries, history and local session access. Restore into an empty profile, then save and verify restored webhook destinations within 24 hours. Personal feed URLs change.

```sh
"$app" export "$HOME/.csbuddy-recovery" "$HOME/connections.vault"
PRIVATE_STORAGE="$HOME/.csbuddy-restored" "$app" restore "$HOME/.csbuddy-recovery" "$HOME/connections.vault"
PRIVATE_STORAGE="$HOME/.csbuddy-restored" "$app" serve "$HOME/.csbuddy-recovery"
```

Use `keychain KEY_FILE` to import into the OS keychain, then move the original recovery file offline and run without a file argument. Check keychain availability first. Alternatively `PRIVATE_PASSWORD_FILE=/secure/password "$app" protect KEY_FILE` writes a separate .protected file. Use the same password file with the protected key on startup. The password must contain at least 16 bytes. Use a unique random password. The wrapper uses Argon2id with 64 MiB, three passes and a fresh salt. Protect and remove redundant plaintext copies after verifying recovery.

Sync is off by default. Set `PRIVATE_SYNC=1` when starting the client to upload encrypted snapshots to csbuddy.dev. An alternative server requires an HTTPS `PRIVATE_ORIGIN`. On a second trusted machine, use the same recovery key and an empty directory. For handover, stop the previous sender first. The relay permits one short-lived delivery lease. A conflict or unavailable sync pauses sending. The relay keeps the latest snapshot. It has no merge history. Export local work before using a fresh profile to retrieve a diverging version. Never treat sync as your only backup.

A root-derived Ed25519 identity certifies each device. A separate root-derived key wraps fresh snapshot keys. Padded XChaCha20-Poly1305 ciphertext binds the vault ID, revision and previous digest. Each request signs a single-use challenge. The relay sees public keys, request times, IP addresses, approximate sizes and revisions. It can withhold updates or replay old snapshots to a new device without a trusted checkpoint. A malicious server can influence public feed content. The compiled app loads local code only.

All enrolled devices have full root authority. To replace a lost device, stop sync across devices. Use `init NEW_KEY`, then `rekey OLD_KEY NEW_KEY NEW_BACKUP` and restore the resulting encrypted backup in a fresh profile with the new key. Check the restored data before retiring the old vault. Rotate provider tokens that a lost device could access. To remove the last synced snapshot, run `erase-sync OLD_KEY` in the original profile. This requires a matching revision. Other holders of the old root can recreate the old vault. Historical backups remain readable with their original keys.
