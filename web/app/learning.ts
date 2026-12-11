// Only attributes supported by the editorial descriptions. Leave other fields unknown.
const formats = new Map([
  ['sqlbolt.com', 'Interactive lessons and exercises'],
  ['sql-practice.com', 'Browser exercises with instant query results'],
  ['www.sql-practice.online', 'Multi-database playground and interview questions'],
  ['mystery.knightlab.com', 'Browser puzzle'],
  [
    'www.codechef.com-practice-sql-case-studies-topic-wise-47ab821a14',
    'Case studies on joins, subqueries and aggregation'
  ]
])
export function learningFormat(slug: string) {
  return formats.get(slug)
}
