import { useState } from 'react'
import { Cloud, LockKeyhole } from 'lucide-react'
import { api } from './connection-client'
import { encodeRecipe } from '../../../shared/connection-transfer'
import type { Config } from '../../../shared/connections'

export function ModePicker({
  hosted,
  cancel,
  recipe
}: {
  hosted: () => void
  cancel: () => void
  recipe?: Config
}) {
  const [local, show] = useState(false)
  return (
    <section className="grid gap-4">
      <h3 className="text-lg font-semibold">Where should this connection run?</h3>
      <div className="grid grid-cols-2 max-sm:grid-cols-1 gap-3">
        {[
          {
            name: 'Hosted',
            icon: Cloud,
            title: 'Always on',
            text: 'No installation. CSBuddy can decrypt your credentials to deliver updates while your devices are off.',
            go: hosted
          },
          {
            name: 'Private',
            icon: LockKeyhole,
            title: 'End-to-end encrypted sync',
            text: 'Only your devices hold the keys. Run the app on your computer or server to deliver updates.',
            go: () => show(true)
          }
        ].map(({ name, icon: Icon, title, text, go }) => (
          <div
            key={name}
            className="flex flex-col items-start gap-2 p-4 border border-(--slate-6) rounded-xl"
          >
            <Icon size={22} className="text-(--mint-11)" />
            <strong>{name}</strong>
            <span className="font-medium">{title}</span>
            <p className="grow text-sm text-(--slate-11)">{text}</p>
            <button type="button" onClick={go}>
              Continue with {name}
            </button>
          </div>
        ))}
      </div>
      {local && (
        <div className="grid gap-3 rounded-xl p-4 bg-(--slate-2)">
          <strong>Private · Preview</strong>
          <p>
            Set up the local app first. Enter credentials and recovery keys only there. No Hosted
            connection will be created.
          </p>
          <a
            href="https://github.com/sametcn99/computer-science-resources/blob/main/docs/private-connections.md"
            target="_blank"
            rel="noreferrer"
          >
            Installation and source code ↗
          </a>
          <a href="http://127.0.0.1:4325" target="_blank" rel="noreferrer">
            Open local app ↗
          </a>
          {recipe && (
            <details>
              <summary>Transfer recipe</summary>
              <p>
                Review filters and source URLs before copying. Destination credentials and custom
                templates are excluded.
              </p>
              <textarea
                aria-label="Recipe settings"
                readOnly
                value={decodeURIComponent(encodeRecipe(recipe))}
              />
            </details>
          )}
        </div>
      )}
      <button type="button" onClick={cancel}>
        Cancel
      </button>
    </section>
  )
}

export function SecurityTools({
  id,
  recoverable,
  run
}: {
  id: string
  recoverable: boolean
  run: (job: () => Promise<void>) => void
}) {
  const [status, update] = useState<{
    passkey: boolean
    sessions: unknown[]
    activity: { sequence: number; at: number; kind: string }[]
  }>()
  const [value, show] = useState('')
  const load = async () => update(await api(id, 'security', {}))
  return (
    <div className="grid gap-3 w-full">
      <button type="button" onClick={() => run(load)}>
        Security &amp; devices
      </button>
      {status && (
        <>
          <small>
            {status.sessions.length} authorized sessions · Passkey {status.passkey ? 'on' : 'off'}
          </small>
          <button
            type="button"
            onClick={() =>
              run(async () => {
                if (status.passkey) {
                  if (!confirm('Remove passkey protection?')) return
                  await api(id, 'passkey-remove', {})
                } else {
                  const { startRegistration } = await import('@simplewebauthn/browser')
                  const options = await api(id, 'passkey-start', {})
                  const response = await startRegistration({ optionsJSON: options })
                  const data = await api(id, 'passkey-finish', { n: options.challenge, response })
                  show(
                    'Save this offline backup code separately from the management key. Both are required if you lose the passkey.\n' +
                      data.backup
                  )
                }
                await load()
              })
            }
          >
            {status.passkey ? 'Remove passkey' : 'Add passkey'}
          </button>
          {!status.passkey && recoverable && (
            <div className="flex flex-wrap gap-2">
              {[true, false].map((enabled) => (
                <button
                  key={String(enabled)}
                  type="button"
                  onClick={() =>
                    run(async () => {
                      if (
                        enabled &&
                        !confirm(
                          'Anyone who knows the URL and reads the webhook can take control. Allow recovery?'
                        )
                      )
                        return
                      await api(id, 'webhook-recovery', { enabled })
                      show('Webhook recovery ' + (enabled ? 'enabled' : 'disabled'))
                    })
                  }
                >
                  {enabled ? 'Enable' : 'Disable'} webhook recovery
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() =>
              run(async () => {
                if (confirm('Sign out other devices and revoke API tokens?')) {
                  await api(id, 'revoke', {})
                  await load()
                }
              })
            }
          >
            Revoke other sessions and API tokens
          </button>
          <button
            type="button"
            onClick={() =>
              run(async () => {
                const data = await api(id, 'issue', { scopes: ['read'] })
                show('Read-only API token · 30 days\n' + data.key)
              })
            }
          >
            Issue read-only API token
          </button>
          {status.activity.map((entry) => (
            <small key={entry.sequence}>
              {new Date(entry.at).toLocaleString()} · {entry.kind}
            </small>
          ))}
          {value && <textarea aria-label="Security result" value={value} readOnly />}
        </>
      )}
    </div>
  )
}
