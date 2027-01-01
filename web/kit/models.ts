import { parse } from './records'
import { type Operation, requireInput as check } from './operation'
type Value = ReturnType<typeof parse>
type Scalar = [string, string, string, string, string]
const scalars: Record<string, Scalar> = {
  go: ['string', 'bool', 'int64', 'float64', 'any'],
  rust: ['String', 'bool', 'i64', 'f64', 'serde_json::Value'],
  python: ['str', 'bool', 'int', 'float', 'Any'],
  java: ['String', 'Boolean', 'Long', 'Double', 'Object'],
  kotlin: ['String', 'Boolean', 'Long', 'Double', 'Any?'],
  csharp: ['string', 'bool', 'long', 'double', 'object?'],
  swift: ['String', 'Bool', 'Int', 'Double', 'String?'],
  graphql: ['String', 'Boolean', 'Int', 'Float', 'String'],
  zod: ['z.string()', 'z.boolean()', 'z.number().int()', 'z.number()', 'z.unknown()'],
  jsdoc: ['string', 'boolean', 'number', 'number', 'unknown'],
  flow: ['string', 'boolean', 'number', 'number', 'mixed'],
  proto: ['string', 'bool', 'int64', 'double', 'string'],
  ddl: ['TEXT', 'BOOLEAN', 'BIGINT', 'DOUBLE PRECISION', 'JSONB'],
  bigquery: ['STRING', 'BOOLEAN', 'INTEGER', 'FLOAT', 'STRING'],
  dart: ['String', 'bool', 'int', 'double', 'Object?'],
  scala: ['String', 'Boolean', 'Long', 'Double', 'Any']
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const snake = (s: string) => s.replace(/([a-z\d])([A-Z])/g, '$1_$2').toLowerCase()
function scalar(v: Value | undefined) {
  return typeof v === 'string'
    ? 0
    : typeof v === 'boolean'
      ? 1
      : typeof v === 'number'
        ? Number.isInteger(v)
          ? 2
          : 3
        : 4
}
function fields(obj: Value | undefined) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj), 'Start with a JSON object.')
  const entries = Object.entries(obj)
  check(entries.length && entries.length <= 250, 'Use 1–250 fields per object.')
  for (const [k] of entries)
    check(/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(k), 'Use simple identifiers beginning with a letter.')
  return entries
}
export const run: Operation = ({ id, text, other }) => {
  const lang = id?.slice(5) ?? '',
    root = other.trim()
  check(/^[A-Z][a-zA-Z0-9_]{0,48}$/.test(root), 'Start the model name with a capital letter.')
  const source = parse(text),
    types = scalars[lang]
  const groups: string[] = [],
    names = new Set<string>()
  let count = 0
  function bigQuery(v: Value, depth = 0): unknown {
    check(depth <= 15, 'Use at most 15 nested objects.')
    return fields(v).map(([name, raw]) => {
      const array = Array.isArray(raw),
        value = array ? raw[0] : raw
      check(!Array.isArray(value), 'BigQuery cannot store a nested array directly.')
      const record = value !== null && typeof value === 'object'
      return {
        name,
        mode: array ? 'REPEATED' : 'NULLABLE',
        type: record ? 'RECORD' : types[scalar(value)],
        fields: record ? bigQuery(value, depth + 1) : undefined
      }
    })
  }
  if (lang === 'bigquery') return JSON.stringify(bigQuery(source), null, 2)
  if (lang === 'ddl')
    return (
      'CREATE TABLE "' +
      root +
      '" (\n' +
      fields(source)
        .map(([k, v]) => '  "' + k + '" ' + types[scalar(v)])
        .join(',\n') +
      '\n);'
    )
  function infer(v: Value | undefined, name: string, depth: number): string {
    check(depth <= 16 && name.length <= 200 && ++count <= 1500, 'Simplify or shorten the sample.')
    if (Array.isArray(v)) {
      check(lang !== 'proto' || !Array.isArray(v[0]), 'Wrap repeated arrays in a message.')
      const inner = infer(v[0], name, depth + 1)
      switch (lang) {
        case 'go':
          return '[]' + inner
        case 'python':
          return 'list[' + inner + ']'
        case 'proto':
          return 'repeated ' + inner
        case 'swift':
        case 'graphql':
          return '[' + inner + ']'
        case 'zod':
          return 'z.array(' + inner + ')'
        case 'rust':
          return 'Vec<' + inner + '>'
        case 'jsdoc':
        case 'flow':
          return 'Array<' + inner + '>'
        case 'scala':
          return 'List[' + inner + ']'
        default:
          return 'List<' + inner + '>'
      }
    }
    if (!v || typeof v !== 'object') {
      if (lang === 'graphql' && typeof v === 'number' && (v > 2147483647 || v < -2147483648))
        return 'Float'
      return types[scalar(v)]
    }
    check(!names.has(name), 'Two object names collide. Rename a field.')
    names.add(name)
    const assigned = new Set<string>()
    const rows = fields(v).map(([k, item], i) => {
      const key = ['rust', 'proto'].includes(lang)
        ? snake(k)
        : ['go', 'csharp'].includes(lang)
          ? cap(k)
          : k
      check(
        !assigned.has(key) && !(lang === 'csharp' && key === name),
        'Rename conflicting properties.'
      )
      assigned.add(key)
      const t = infer(item, name + cap(k), depth + 1)
      switch (lang) {
        case 'go':
          return (
            key +
            ' ' +
            t +
            ' ' +
            String.fromCharCode(96) +
            'json:"' +
            k +
            '"' +
            String.fromCharCode(96)
          )
        case 'rust':
          return '#[serde(rename = "' + k + '")]\n  pub r#' + key + ': ' + t + ','
        case 'csharp':
          return '[property: JsonPropertyName("' + k + '")] ' + t + ' ' + key
        case 'java':
          return t + ' ' + k
        case 'kotlin':
          return 'val ' + k + ': ' + t
        case 'swift':
          return 'let ' + k + ': ' + t
        case 'zod':
          return JSON.stringify(k) + ': ' + t + ','
        case 'jsdoc':
          return ' * @property {' + t + '} ' + k
        case 'proto':
          return t + ' ' + key + ' = ' + (i + 1) + ' [json_name = "' + k + '"];'
        case 'flow':
          return JSON.stringify(k) + ': ' + t + ','
        case 'dart':
          return 'final ' + t + ' ' + k + ';'
        default:
          return k + ': ' + t
      }
    })
    const body = '\n  ' + rows.join('\n  ') + '\n'
    const params = '(\n  ' + rows.join(',\n  ') + '\n)'
    let group: string
    switch (lang) {
      case 'go':
        group = 'type ' + name + ' struct {' + body + '}'
        break
      case 'rust':
        group = '#[derive(Debug, Serialize, Deserialize)]\npub struct ' + name + ' {' + body + '}'
        break
      case 'python':
        group = 'class ' + name + '(BaseModel):\n    ' + rows.join('\n    ')
        break
      case 'java':
        group = 'record ' + name + params + ' {}'
        break
      case 'kotlin':
        group = 'data class ' + name + params
        break
      case 'csharp':
        group = 'public record ' + name + params + ';'
        break
      case 'swift':
        group = 'struct ' + name + ': Codable {' + body + '}'
        break
      case 'graphql':
        group = 'type ' + name + ' {' + body + '}'
        break
      case 'zod':
        group = 'export const ' + name + ' = z.object({' + body + '});'
        break
      case 'jsdoc':
        group = '/**\n * @typedef {Object} ' + name + '\n' + rows.join('\n') + '\n */'
        break
      case 'flow':
        group = 'type ' + name + ' = {|' + body + '|};'
        break
      case 'proto':
        group = 'message ' + name + ' {' + body + '}'
        break
      case 'scala':
        group = 'case class ' + name + params
        break
      default:
        group =
          'class ' +
          name +
          ' {' +
          body +
          '  const ' +
          name +
          '({' +
          [...assigned].map((k) => 'required this.' + k).join(', ') +
          '});\n}'
    }
    groups.push(group)
    return name
  }
  fields(source)
  infer(source, root, 0)
  const preamble: Record<string, string> = {
    go: 'package model',
    rust: 'use serde::{Serialize, Deserialize};',
    python: 'from typing import Any\nfrom pydantic import BaseModel',
    java: 'import java.util.List;',
    csharp: 'using System.Text.Json.Serialization;\nusing System.Collections.Generic;',
    proto: 'syntax = "proto3";',
    zod: "import { z } from 'zod';"
  }
  return [preamble[lang], ...groups].filter(Boolean).join('\n\n')
}
