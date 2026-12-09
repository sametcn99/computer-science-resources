import { readCatalog } from '../data/catalog.ts'
import { validateFile, validateSummaries } from './catalog-validation.mjs'

const categories = readCatalog(validateFile)
const topics = categories.flatMap((c) => c.subcategories)
const entries = topics.flatMap((t) => t.resources)
const summaries = validateSummaries(entries)
console.log(
  `Validated ${categories.length} categories, ${topics.length} topics and ${entries.length} entries (${summaries.size} distinct URLs).`
)
