export type Source = { name: string; url: string; topic: string }
export type Post = {
  kind?: 'resource'
  title: string
  url: string
  published: string | null
  summary: string
  source: Source
}
