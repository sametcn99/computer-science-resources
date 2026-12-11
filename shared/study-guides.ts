import type { Entry } from './resources'

type Guide = { title: string; description: string; steps: [string, string][] }
const guides: Record<string, Guide> = {
  '/resources/interactive/sql-practice': {
    title: 'SQL Practice Exercises and Interview Questions',
    description:
      'Choose a guided lesson for your first query, practise aggregation on real tables or test your interview skills against expected results.',
    steps: [
      ['https://sqlbolt.com/', 'Learn SELECT and filters with guided exercises.'],
      ['https://sqlzoo.net/', 'Practise joins on a second dataset.'],
      ['https://pgexercises.com/', 'Compare aggregate and window queries on club bookings.']
    ]
  },
  '/resources/interactive/sql-practice/free': {
    title: 'Free SQL Practice Sites for SELECT, JOINs and Window Functions',
    description:
      'Start with guided SQL lessons, practise joins on sample tables, then try window functions with free exercises from SQLBolt, SQLZoo and PostgreSQL Exercises.',
    steps: [
      ['https://sqlbolt.com/', 'Write a SELECT query and explain why each row matches.'],
      ['https://sqlzoo.net/', 'Predict the row count before joining two tables.'],
      ['https://pgexercises.com/', 'Keep each booking visible while computing totals.']
    ]
  },
  '/resources/interview/system-design': {
    title: 'System Design Interview Practice and Real-World Case Studies',
    description:
      'Sketch a URL shortener, compare your design with a worked example, then explore case studies on scaling, storage and reliability.',
    steps: [
      [
        'https://github.com/donnemartin/system-design-primer',
        'Estimate traffic and design keys before reading the Bit.ly solution.'
      ],
      [
        'https://highscalability.com/',
        'Find a case study and compare its constraints with your assumptions.'
      ],
      ['https://microservices.io/', 'Explain how a failed operation would be reversed.']
    ]
  },
  '/resources/devops/container-kubernetes': {
    title: 'Docker and Kubernetes Labs by Setup and Skill Level',
    description:
      'Choose a browser lab or use your own cluster. Compare setup requirements before you deploy and scale a sample application.',
    steps: [
      ['https://docs.docker.com/get-started/', 'Install Docker locally and run a container.'],
      ['https://killercoda.com/', 'For a browser lab, check the session limit and plan first.'],
      [
        'https://kubernetes.io/docs/tutorials/kubernetes-basics/',
        'Use a running cluster to deploy and scale an app.'
      ]
    ]
  }
}
export function studyGuide(base: string, rows: Entry[]) {
  const guide = guides[base]
  if (!guide) return
  return {
    ...guide,
    steps: guide.steps.map(([url, task]) => {
      const row = rows.find((row) => row.url === url)
      if (!row) throw Error('Missing study guide resource ' + url + ' in ' + base)
      return { name: row.name, slug: row.slug, price: row.price, task }
    })
  }
}
