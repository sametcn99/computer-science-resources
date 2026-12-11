import { categories } from '../catalog'
export const counts = categories.flatMap((c) =>
  c.topics.map((t) => {
    const count = (price: string) => t.rows.filter((r) => r.price === price).length
    return {
      name: t.name,
      path: '/resources/' + c.id + (c.topics.length > 1 ? '/' + t.id : ''),
      free: count('free'),
      freemium: count('freemium'),
      paid: count('paid')
    }
  })
)
