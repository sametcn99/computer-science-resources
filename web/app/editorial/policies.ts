export const policies = {
  publishers: {
    title: 'For publishers',
    description:
      'How CSBuddy discovers RSS & Atom feeds, credits your work and shares excerpts. Choose how your publication appears or request removal.'
  },
  bot: {
    title: 'CSBuddyBot',
    description:
      'CSBuddyBot checks public RSS & Atom feeds for new articles and updates catalog previews. Learn how to identify its requests and control access to your site.'
  },
  copyright: {
    title: 'Copyright and removal',
    description:
      'Report a copyright concern privately, correct a byline or ask CSBuddy to remove a post, excerpt, feed or catalog listing.'
  },
  privacy: {
    title: 'Privacy',
    description:
      'Learn what stays in your browser, what CSBuddy processes for RSS and Connections, and how to manage or delete your data.'
  },
  notices: {
    title: 'Licenses and notices',
    description:
      'Find the license for CSBuddy, its dependencies, browser engines, fonts and artwork. Read the original notices and compare package versions.'
  },
  terms: {
    title: 'Terms of use',
    description:
      'Guidelines for using CSBuddy, its public API and Connections, including attribution, third-party rights and responsible access.'
  }
}
export type PolicyName = keyof typeof policies
export const policyNames = Object.keys(policies) as PolicyName[]
