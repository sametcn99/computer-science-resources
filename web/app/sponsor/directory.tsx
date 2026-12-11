import Image from 'next/image'

export type GitHubSponsor = {
  login: string
  name: string | null
  avatarUrl: string
  kind: 'User' | 'Organization'
}

export function SponsorDirectory({ sponsors }: { sponsors: GitHubSponsor[] }) {
  return (
    <div
      className="footer-sponsor-groups flex justify-center flex-wrap gap-[14px_36px] m-[16px_auto_12px]
        [&_section]:min-w-[min(220px,100%)] [&_h3]:m-[0_0_8px] [&_h3]:text-(--slate-12) [&_h3]:text-[13px] [&_p]:m-0
        [&_p]:text-(--soft) [&_p]:text-[12px]"
    >
      {(
        [
          ['User', 'Individuals'],
          ['Organization', 'Organizations']
        ] as const
      ).map(([kind, title]) => {
        const group = sponsors.filter((sponsor) => sponsor.kind === kind)
        return (
          <section key={kind} aria-labelledby={'sponsor-group-' + kind}>
            <h3 id={'sponsor-group-' + kind}>{title}</h3>
            {group.length ? (
              <ul
                className="footer-sponsor-accounts flex justify-center flex-wrap gap-[6px] [&_a]:inline-flex [&_a]:items-center
                  [&_a]:gap-[7px] [&_a]:p-[5px_8px] [&_a]:[border:1px_solid_var(--line)] [&_a]:rounded-[8px]
                  [&_img]:rounded-[6px] [&_img]:[background:var(--slate-4)]"
              >
                {group.map(({ login, avatarUrl, name }) => (
                  <li key={login}>
                    <a href={'https://github.com/' + login}>
                      <Image
                        src={avatarUrl}
                        width={28}
                        height={28}
                        alt=""
                        unoptimized
                        referrerPolicy="no-referrer"
                      />
                      <span>{name || '@' + login}</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No public {kind === 'User' ? 'individual' : 'organization'} sponsors yet.</p>
            )}
          </section>
        )
      })}
    </div>
  )
}
