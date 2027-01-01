import { YAML } from 'bun'
import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { groups } from '../shared/resource-facets'
import { reportLink, reportLinks, reportPost } from '../web/app/issue-links'
import { version } from '../web/app/profile/backup'
import { repo, submissionPolicy } from '../web/app/shared'
import { tools } from '../web/app/tools/registry'
import { toolSuggestion } from '../web/app/tools/suggest'

type Field = {
  type: string
  id: string
  attributes: {
    label: string
    value?: string
    options?: (string | { label: string; required: boolean })[]
    multiple?: boolean
  }
  validations?: { required?: boolean }
}
type Form = {
  name: string
  description: string
  title: string
  type: string
  labels: string[]
  body: Field[]
}

const dir = '.github/ISSUE_TEMPLATE/'
const read = (path: string) => readFileSync(path, 'utf8')
const forms = new Map<string, Form>()
function field(file: string, id: string) {
  const item = forms.get(file)?.body.find((row) => row.id === id)
  if (!item) throw new Error('Missing ' + file + ' field ' + id)
  return item
}
function distinct(items: string[]) {
  const keys = items.map((x) => x.trim().toLowerCase())
  expect(keys).not.toContain('')
  expect(new Set(keys).size).toBe(keys.length)
}

for (const file of readdirSync(dir).filter((n) => n.endsWith('.yml') && n !== 'config.yml')) {
  const form = YAML.parse(read(dir + file)) as Form
  forms.set(file, form)
  test(file + ' has valid field IDs, distinct choices and a required response', () => {
    expect(form.name.trim()).toBeTruthy()
    expect(form.description.trim()).toBeTruthy()
    expect(form.title.trim()).toBeTruthy()
    expect(['Bug', 'Task', 'Feature']).toContain(form.type)
    expect(form.labels.length).toBeGreaterThan(0)
    distinct(form.labels)
    const inputs = form.body.filter((f) => f.type !== 'markdown')
    distinct(inputs.map((f) => f.id))
    distinct(inputs.map((f) => f.attributes.label))
    expect(inputs.some((f) => f.validations?.required === true)).toBeTrue()
    for (const { type, id, attributes: a, validations } of form.body) {
      if (type === 'markdown') {
        expect(a.value?.trim()).toBeTruthy()
        continue
      }
      expect(['input', 'textarea', 'dropdown', 'checkboxes']).toContain(type)
      expect(id).toMatch(/^[a-zA-Z0-9_-]+$/)
      if (validations) expect(typeof validations.required).toBe('boolean')
      if (type === 'dropdown' || type === 'checkboxes') {
        const choices = a.options ?? []
        expect(choices.length).toBeGreaterThan(0)
        distinct(
          choices.map((choice) => {
            if (typeof choice === 'string') {
              expect(type).toBe('dropdown')
              return choice
            }
            expect(type).toBe('checkboxes')
            expect(typeof choice.required).toBe('boolean')
            return choice.label
          })
        )
      }
    }
  })
}

test('issue chooser and documentation link to existing forms', () => {
  distinct([...forms.values()].map((f) => f.name))
  const config = YAML.parse(read(dir + 'config.yml')) as {
    contact_links: { name: string; url: string; about: string }[]
  }
  expect(config.contact_links.length).toBeGreaterThan(0)
  for (const link of config.contact_links) {
    expect(link.name.trim() && link.about.trim()).toBeTruthy()
    expect(new URL(link.url).protocol).toBe('https:')
  }
  const paths = [
    ...[...forms.keys()].map((f) => dir + f),
    'README.md',
    'CONTRIBUTING.md',
    ...readdirSync('docs')
      .filter((f) => f.endsWith('.md'))
      .map((f) => 'docs/' + f),
    'web/app/footer.tsx',
    'web/app/library.tsx',
    'web/app/about/page.tsx',
    'web/app/api/v1/route.ts'
  ]
  for (const path of paths)
    for (const [, name] of read(path).matchAll(/issues\/new\?template=([\w.-]+\.yml)/g))
      expect(forms.has(name), path + ' links to ' + name).toBeTrue()
  for (const link of Object.values(reportLinks)) {
    expect(new URL(link).searchParams.size).toBe(1)
    expect(forms.has(new URL(link).searchParams.get('template')!)).toBeTrue()
    expect(read('CONTRIBUTING.md')).toContain(link)
  }
})

test('form choices track the catalog filters and all supported backup versions', () => {
  for (const name of ['Level', 'Setup']) {
    const f = field('resource.yml', name.toLowerCase())
    expect(f.attributes.multiple).toBeTrue()
    expect(f.attributes.options).toEqual(groups[name])
  }
  for (const id of ['url', 'price', 'access'])
    expect(field('resource.yml', id).validations?.required).toBeTrue()
  expect(field('resource.yml', 'access').attributes.options).toContain('Unsure')
  for (let i = 1; i <= version; i++)
    expect(
      field('backup.yml', 'format').attributes.options?.some(
        (o) => typeof o === 'string' && o.split(' ').slice(0, 2).join(' ') === 'JSON v' + i
      )
    ).toBeTrue()
  for (const name of ['profile', 'backup', 'search']) {
    const intro = forms.get(name + '.yml')!.body[0].attributes.value
    expect(intro).toMatch(/private|personal/i)
    expect(intro).toMatch(/fictional|made-up/i)
  }
})

test('public report links prefill matching fields and omit sensitive address components', () => {
  for (const href of [
    reportLink('example.org'),
    reportPost('https://example.org/', 'https://example.org/entry')
  ]) {
    expect(href.startsWith(repo + '/issues/new?')).toBeTrue()
    const params = new URL(href).searchParams
    expect(params.size).toBe(3)
    for (const [key, value] of params) {
      if (key === 'template') continue
      const item = field(params.get('template')!, key)
      if (item.type === 'dropdown') expect(item.attributes.options).toContain(value)
    }
  }
  expect(new URL(reportLink('test#fragment')).searchParams.has('resource')).toBeFalse()
  for (const input of [
    'https://example.org/a?token=private',
    'https://example.org/a#private',
    'https://name:pass@example.org/',
    'https://localhost/',
    'https://127.0.0.1/a',
    'https://[::1]/',
    'http://example.org/',
    'invalid'
  ]) {
    expect([...new URL(reportPost(input, input)).searchParams]).toEqual([
      ['template', 'rss-content.yml']
    ])
  }
})

test('tool proposals describe a reproducible task and cover every Toolbox category', () => {
  const form = forms.get('tool.yml')!
  expect(form.name).toBe('Suggest a tool')
  expect(form.type).toBe('Feature')
  expect(form.body[0].attributes.value).toMatch(/fictional examples/i)
  expect(form.labels).toContain('enhancement')
  const categories = new Set(tools.map((row) => row[3]))
  expect(field('tool.yml', 'category').attributes.options?.toSorted()).toEqual(
    [...categories, 'Other or unsure'].sort()
  )
  for (const id of ['tool-name', 'category', 'problem', 'sample-input', 'expected-output']) {
    expect(field('tool.yml', id).validations?.required).toBeTrue()
  }
  expect(
    field('tool.yml', 'privacy').attributes.options?.some(
      (o) => typeof o === 'object' && o.required
    )
  ).toBeTrue()
  for (const id of ['related', 'controls', 'edge-cases', 'implementation'])
    expect(field('tool.yml', id).validations?.required).not.toBeTrue()
})

test('Suggest a tool sends only registry categories and canonical public tool URLs', () => {
  const url = repo + '/issues/new?template=tool.yml'
  expect(toolSuggestion()).toBe(url)
  for (const name of ['WebAssembly', 'All tools', 'Pinned', 'secret?key=abc', 'constructor']) {
    expect(toolSuggestion(name, 'json?file=private')).toBe(url)
  }
  expect(field('tool.yml', 'related').type).toBe('input')
  expect(field('tool.yml', 'category').type).toBe('dropdown')
  for (const category of new Set(tools.map((t) => t[3]))) {
    expect(toolSuggestion(category)).toBe(url + '&category=' + category)
  }
  for (const [id, , , category] of tools) {
    const link = new URL(toolSuggestion(undefined, id))
    expect(Object.fromEntries(link.searchParams)).toEqual({
      template: 'tool.yml',
      category,
      related: 'https://csbuddy.dev/tools/' + id
    })
  }
})

test('new suggestions require a collection, two goals and disclosure', () => {
  for (const id of ['example1', 'example2', 'goal1', 'goal2', 'affiliation', 'method'])
    expect(field('resource.yml', id).validations?.required).toBeTrue()
  const checks = field('resource.yml', 'eligibility').attributes.options!
  expect(checks.length).toBeGreaterThanOrEqual(7)
  expect(checks.every((item) => typeof item === 'object' && item.required)).toBeTrue()
  expect(forms.get('resource.yml')!.body[0].attributes.value).toContain(
    '#new-community-submissions'
  )
  expect(read('CONTRIBUTING.md')).toContain('## New community submissions')
})

test('agents ask privately for a separate opt-in without adding a star field', () => {
  const form = forms.get('resource.yml')!
  for (const guide of [form.body[0].attributes.value, submissionPolicy]) {
    expect(guide).toMatch(/once in private/i)
    expect(guide).toContain('Never star without separate, explicit consent')
  }
  expect(submissionPolicy).toContain(repo)
  for (const field of form.body.filter((item) => item.type !== 'markdown'))
    expect(JSON.stringify(field)).not.toMatch(/\bstar(?:s|red|ring)?\b/i)
})
