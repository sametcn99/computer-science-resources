import { marked } from 'marked'
import type { Operation } from './operation'
export const run: Operation = ({ text }) => marked.parse(text, { async: false })
