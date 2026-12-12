import formatData from '../../data/catalog-settings/learning-formats.json'
// Only attributes supported by the editorial descriptions. Leave other fields unknown.
const formats = new Map(Object.entries(formatData))
export function learningFormat(slug: string) {
  return formats.get(slug)
}
