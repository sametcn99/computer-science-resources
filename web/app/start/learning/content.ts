import { topics, topicById, cycle, stable, dailyTopic } from './topics'
import quizzes from '../../../../data/start/quizzes.json'
import challenges from '../../../../data/start/challenges.json'
import papers from '../../../../data/start/papers.json'
import resources from '../../../../data/start/resources.json'

export const collection = { topics, quizzes, challenges, papers }

export type Paper = (typeof papers)[number]
export type Challenge = (typeof challenges)[number]
export type Quiz = (typeof quizzes)[number]
export const subjects = [
  'Algorithms',
  'SQL',
  'Data structures',
  'System design',
  'Debugging',
  'Linux and networking',
  'CS fundamentals'
]

export const paperById = new Map(papers.map((p) => [p.id, p]))
export const resource = (id: string) =>
  Object.hasOwn(resources, id) ? resources[id as keyof typeof resources] : undefined
export function daily(day: number, interests: string[], chosen = '', exclude: string[] = []) {
  const relevant = (r: { subject: string }) => interests.includes(r.subject)
  const topic = dailyTopic(day, interests, chosen)
  const weekday = (((day + 3) % 7) + 7) % 7
  const challengesToday = challenges.filter((r) => r.weekday === weekday).sort(stable)
  const challenge = cycle(challengesToday, Math.floor((day + 3) / 7), (c) =>
    relevant(topicById.get(c.topic)!)
  )
  const quiz = quizzes.find((q) => q.topic === topic.id)!
  const pool = papers.filter((p) => !exclude.includes(p.url)).sort(stable)
  const paper = cycle(pool, day, relevant)
  return { topic, challenge, quiz, paper }
}
