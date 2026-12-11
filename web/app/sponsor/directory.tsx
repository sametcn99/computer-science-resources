import Image from 'next/image'

export type GitHubSponsor = {
  login: string
  name: string | null
  avatarUrl: string
  kind: 'User' | 'Organization'
}

export function SponsorDirectory({ sponsors }: { sponsors: GitHubSponsor[] }) {
  return (
    <div className="footer-sponsor-groups">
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
              <ul className="footer-sponsor-accounts">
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
