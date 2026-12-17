import type { Entry } from './resources'
import { normalize } from './search'
export const technologies = [
  'PostgreSQL',
  'MySQL',
  'SQLite',
  'MongoDB',
  'Redis',
  'Kubernetes',
  'Docker',
  'React',
  'JavaScript',
  'TypeScript',
  'Python',
  'Rust',
  'Java',
  'Go',
  'C++',
  'C#',
  'Linux',
  'Terraform',
  'AWS',
  'GraphQL',
  'Swift',
  'Kotlin'
]
export function techLabels(text: string) {
  const tokens = new Set(normalize(text).split(' '))
  return technologies.filter(
    (t) =>
      (t !== 'Go' && tokens.has(t.toLowerCase())) ||
      (t === 'Go' &&
        (tokens.has('golang') ||
          /\bGo (?:language|programming|modules?|tutorial|concurrency|runtime)\b/.test(text))) ||
      (t === 'PostgreSQL' && tokens.has('postgres')) ||
      (t === 'Kubernetes' && tokens.has('k8s'))
  )
}
const subjects: Record<string, RegExp> = {
  Databases:
    /\b(sql|postgres(?:ql)?|mysql|database[s]?|sqlite|mongodb|redis|mariadb|nosql|indexing)\b/i,
  Infrastructure: /\b(aws|docker|cloud|kubernetes|k8s|devops|terraform|containers?|azure|gcp)\b/i,
  Systems: /\b(kernel|linux|memory|concurrency|compiler|operating systems?|threads?|cpu)\b/i,
  Web: /\b(web|css|html|react|angular|vue|frontend|next\.js|browser|javascript|typescript)\b/i,
  Backend: /\b(api[s]?|backend|grpc|microservices?|server|node\.js|django|spring boot)\b/i,
  Security: /\b(security|cve|authentication|oauth|vulnerabilities|encryption|xss)\b/i,
  AI: /\b(ai|llms?|machine learning|neural|gpt|inference|transformers?|embeddings?)\b/i,
  Mobile: /\b(android|ios|swiftui|flutter|react native)\b/i,
  Programming: /\b(golang|python|rust|java|programming|code|algorithm[s]?|coding|c#|kotlin|ruby)\b/i
}
export const topics = Object.keys(subjects)
export function classify(text: string) {
  return topics.filter((k) => subjects[k].test(text))
}
export function labels(text: string) {
  const rules: Record<string, RegExp> = {
    Beginner:
      /\b(beginner[s]?|first[- ]time learners?|basics for|introductory|from basic to|novice[s]?|no prior (?:knowledge|experience)|getting started|first steps|from scratch|for newcomers)\b/i,
    Intermediate: /\bintermediate\b/i,
    Advanced: /\badvanced\b/i,
    Browser:
      /\b(browser[- ]based|in (?:your|the) browser|online playground|in-browser|browser exercises|browser (?:editor|playground|puzzle|environment)|runs? in a browser)\b/i,
    'No account':
      /\b(no (?:account|sign.?up|registration)|without (?:an account|signing (?:up|in)|registration))\b/i,
    'Account required':
      /\b(?:requires signing in|requires (?:a free |an )?account|sign.in required|registration required)\b/i,
    Local:
      /\b(local installation|install locally|local setup|run locally|install [a-z]+ with (?:cargo|npm|pip))\b/i,
    Cloud: /\b(cloud environment|cloud lab|hosted workspace)\b/i,
    Practice: /\b(exercises?|practice|labs?|hands-on|challenges?|playground|puzzle[s]?)\b/i,
    Course: /\b(courses?|curriculum|lessons?|tutorials?)\b/i,
    Reading: /\b(articles?|blogs?|books?|reading|written)\b/i,
    Interactive: /\b(interactive|browser[- ]based|in[- ]browser|playground|auto[- ]graded)\b/i,
    'Mock interview': /\bmock interviews?\b/i,
    Book: /\b(?:books?|textbooks?|e-?books?)\b/i,
    Documentation: /\b(?:documentation|reference manuals?)\b/i,
    Video: /\b(videos?|lectures?|playlist)\b/i,
    Project: /\b(projects?|build your own)\b/i,
    Minutes: /\b\d+[- ]minutes?\b/i,
    Hours: /\b\d+[- ]hours?\b/i,
    'Days or weeks': /\b\d+[- ](?:days?|weeks?)\b/i
  }
  const positive = text.replace(
    /\b(?:no|without|does not require|doesn't require)\b[^.,!?\n]{0,45}\b(?:local installation|local setup|install locally|run locally|registration required|sign.in required)\b/gi,
    ''
  )
  return Object.keys(rules).filter((k) =>
    rules[k].test(k === 'Local' || k === 'Account required' ? positive : text)
  )
}
export const groups: Record<string, string[]> = {
  Level: ['Beginner', 'Intermediate', 'Advanced'],
  Format: [
    'Interactive',
    'Course',
    'Reading',
    'Project',
    'Video',
    'Practice',
    'Book',
    'Documentation',
    'Mock interview'
  ],
  Setup: ['Browser', 'Local', 'Cloud'],
  Access: ['No account', 'Account optional', 'Account required'],
  Duration: ['Minutes', 'Hours', 'Days or weeks'],
  Language: ['English', 'French', 'German', 'Spanish', 'Turkish', 'Portuguese'],
  Maintenance: ['Active', 'Archived'],
  License: ['Open source', 'Closed source'],
  Review: ['Reviewed recently', 'Access unconfirmed'],
  Subject: topics,
  Technology: technologies
}
export const validFacets = new Set(Object.values(groups).flat())
// Explicit editorial annotations take priority over text hints. Never infer
// license, account policy or maintenance from a technology mentioned by a blog.
export function deriveFacets(
  row: Entry,
  summary = '',
  now = Date.now(),
  info?: Record<string, string | string[]>,
  formatDescription?: string
) {
  const article = row.category === 'articles-research'
  const title = [row.name, row.description, formatDescription].join(' ')
  const body = article ? title : [title, summary].join(' ')
  const automatic = labels(body)
  const tags = new Set([...classify(body), ...techLabels(body)])
  for (const field of [
    'Level',
    'Setup',
    'Access',
    'Format',
    'Duration',
    'License',
    'Maintenance',
    'Language'
  ]) {
    // A free preview or a mention of registration can describe a different
    // activity. Only use the account policy from a dated editorial review.
    if (field === 'Access' && row.accessCheck?.status !== 'reviewed') continue
    const values = info?.[field.toLowerCase()]
    if (values) {
      for (const value of Array.isArray(values) ? values : [values]) tags.add(value)
      continue
    }
    if (field === 'Access' || (article && field !== 'Format')) continue
    for (const value of groups[field]) if (automatic.includes(value)) tags.add(value)
  }
  if (!info?.format) {
    if (article) tags.add('Reading')
    if (row.category === 'practice-projects') tags.add('Project')
    if (row.category === 'courses') tags.add('Course')
    if (row.category === 'interactive') tags.add('Practice')
    if (/\bvideo\b/i.test(row.topic)) tags.add('Video')
  }
  if (
    row.accessCheck?.status === 'reviewed' &&
    Date.parse(row.accessCheck.date) > now - 90 * 86400000
  )
    tags.add('Reviewed recently')
  if (row.accessCheck?.status === 'unconfirmed') tags.add('Access unconfirmed')
  return [...tags]
}
export function dimension(labels: string[] | undefined, group: string) {
  return groups[group].filter((tag) => labels?.includes(tag)).join(', ') || 'Unknown'
}

const accountTerms =
  /\b(?:(?:without|no)\s+(?:(?:a|an)\s+)?(?:account|sign[ -]?up|sign[ -]?in|signing\s+(?:up|in)|registration|login|log[ -]?in)(?:\s+(?:needed|required))?|(?:registration|sign[ -]?up|account)\s+(?:not required|free))\b/gi
const browserTerms = /\b(?:in (?:your |the |a )?browser|browser[- ]based|in-browser)\b/gi
export function resourceQuery(query: string) {
  const constraints: string[] = []
  if (/^https?:\/\//i.test(query)) return { text: query, constraints }
  function remove(input: string, pattern: RegExp, name: string) {
    return input.replace(pattern, () => {
      if (!constraints.includes(name)) constraints.push(name)
      return ' '
    })
  }
  let text = remove(query, accountTerms, 'No account')
  text = remove(text, browserTerms, 'Browser')
  // Keep title matches for unqualified queries such as "Advanced Linux".
  if (constraints.length || /\bfor beginners?\b/i.test(text)) {
    for (const level of groups.Level)
      text = remove(
        text,
        new RegExp('\\b(?:for )?' + level + (level === 'Beginner' ? 's?' : '') + '\\b', 'gi'),
        level
      )
  }
  return { text: text.replace(/\s+/g, ' ').trim(), constraints }
}
export function queryParts(query: string) {
  const { text, constraints } = resourceQuery(query)
  return [
    ...text.split(/\s+/).filter(Boolean),
    ...constraints.map((constraint) =>
      constraint === 'Browser' ? 'in browser' : constraint.toLowerCase()
    )
  ]
}
