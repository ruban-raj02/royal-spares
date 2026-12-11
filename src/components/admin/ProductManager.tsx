'use client'

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  FileJson,
  Home,
  Info,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  Table2,
  Trash2,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { inr } from '@/lib/data'
import { PartOemBadge } from '@/components/ui/part-oem-badge'

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

const ADMIN_TITLE = 'Royal Spares Admin'
const DISPLAY_FONT = 'font-[family-name:var(--font-fraunces)]'
const PAGE_SIZE = 24
const PRICE_STEP = 50
const DELETE_DELAY_S = 20
const SAVE_DELAY_S = 20 // every save (edit, new, copy, JSON) waits this long so it can be cancelled
const REVIEW_COUNT = 3

// Supabase Storage bucket used when an image is saved as a relative path (e.g. "parts/abc.webp").
// Full URLs (https://...) and paths starting with "/" are used as they are.
const IMAGE_BUCKET = 'products'

const SUMMARY_COLUMNS =
  'id, name, oem_ref, subtitle, price_inr, mrp_inr, images, category, fitment, compatibility'

type Product = Record<string, any>

type Pending = {
  key: string
  kind: 'delete' | 'update' | 'create'
  productId: string
  name: string
  totalMs: number
  endsAt: number
  restore?: () => void
}

type Notice = { text: string; tone: 'ok' | 'error' | 'info' }

/* ------------------------------------------------------------------ */
/* Product schema (one source of truth for the table form AND JSON)    */
/* ------------------------------------------------------------------ */

type Issue = { field: string; message: string }

const OBJECT_FIELDS = ['category', 'fitment', 'pricing', 'policy', 'warranty'] as const
const LIST_FIELDS = ['images', 'compatibility', 'installation_steps'] as const
const REVIEW_KEYS = ['title', 'body', 'author', 'rating', 'verified']

const ALLOWED_KEYS = [
  'id',
  'oem_ref',
  'name',
  'subtitle',
  'description',
  'price_inr',
  'mrp_inr',
  ...OBJECT_FIELDS,
  ...LIST_FIELDS,
  'box_contents',
  'reviews',
]

const LABELS: Record<string, string> = {
  id: 'ID',
  oem_ref: 'OEM ref',
  name: 'Product name',
  subtitle: 'Subtitle',
  description: 'Description',
  price_inr: 'Selling price',
  mrp_inr: 'MRP',
  category: 'Category',
  fitment: 'Fitment details',
  pricing: 'Extra price details',
  policy: 'Return policy',
  warranty: 'Warranty',
  images: 'Images',
  compatibility: 'Compatible motorcycles',
  installation_steps: 'Installation steps',
  box_contents: 'What’s in the box',
  reviews: 'Reviews',
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

const rootOf = (field: string) => field.split('.')[0]
const pathOf = (field: string) => field.replace(/\.(\d+)/g, '[$1]')
const issuesFor = (issues: Issue[], ...roots: string[]) => issues.filter((i) => roots.includes(rootOf(i.field)))

const SECTION_OF: Record<string, string> = {
  name: 'basics',
  oem_ref: 'basics',
  subtitle: 'basics',
  id: 'basics',
  price_inr: 'price',
  mrp_inr: 'price',
}
const anchorOf = (field: string) => `sec-${SECTION_OF[rootOf(field)] ?? rootOf(field)}`

function validateProduct(input: unknown): Issue[] {
  const issues: Issue[] = []
  const add = (field: string, message: string) => issues.push({ field, message })

  if (!isPlainObject(input)) {
    return [{ field: 'root', message: 'The data must be one JSON object that starts with { and ends with }' }]
  }
  const row = input

  for (const k of Object.keys(row)) {
    if (!ALLOWED_KEYS.includes(k)) add(k, `"${k}" is not a product field. Remove it.`)
  }

  if (row.id != null && typeof row.id !== 'string') add('id', 'ID must be text')

  for (const k of ['name', 'oem_ref'] as const) {
    if (!isText(row[k])) add(k, `${LABELS[k]} is required`)
  }
  for (const k of ['subtitle', 'description'] as const) {
    if (row[k] != null && typeof row[k] !== 'string') add(k, `${LABELS[k]} must be text`)
  }

  const price = row.price_inr
  const priceOk = typeof price === 'number' && Number.isFinite(price) && price > 0
  if (!priceOk) add('price_inr', 'Selling price must be a number above 0')

  const mrp = row.mrp_inr
  if (mrp != null) {
    if (typeof mrp !== 'number' || !Number.isFinite(mrp) || mrp <= 0) add('mrp_inr', 'MRP must be a number above 0')
    else if (priceOk && mrp < (price as number)) add('mrp_inr', 'MRP cannot be lower than the selling price')
  }

  for (const k of OBJECT_FIELDS) {
    if (!(k in row)) add(k, `"${k}" is missing (use {} if empty)`)
    else if (!isPlainObject(row[k])) add(k, `${LABELS[k]} must be an object like { "name": "value" }`)
  }

  for (const k of LIST_FIELDS) {
    if (!(k in row)) add(k, `"${k}" is missing (use [] if empty)`)
    else if (!Array.isArray(row[k])) add(k, `${LABELS[k]} must be a list like [ "item 1", "item 2" ]`)
    else
      (row[k] as unknown[]).forEach((item, i) => {
        if (!(isText(item) || isPlainObject(item))) add(k, `${LABELS[k]}: item ${i + 1} must be text`)
      })
  }

  if (!('box_contents' in row)) add('box_contents', '"box_contents" is missing (use { "items": [] } if empty)')
  else if (!isPlainObject(row.box_contents) || !Array.isArray(row.box_contents.items))
    add('box_contents', 'What’s in the box must look like { "items": [ "1 x part" ] }')
  else
    (row.box_contents.items as unknown[]).forEach((item, i) => {
      if (!(isText(item) || isPlainObject(item))) add('box_contents', `What’s in the box: item ${i + 1} must be text`)
    })

  if (!('reviews' in row)) add('reviews', '"reviews" is missing')
  else if (!Array.isArray(row.reviews)) add('reviews', 'Reviews must be a list of review objects')
  else {
    const list = row.reviews as unknown[]
    if (list.length !== REVIEW_COUNT) {
      add('reviews', `Exactly ${REVIEW_COUNT} reviews are needed (there ${list.length === 1 ? 'is' : 'are'} ${list.length})`)
    }
    list.forEach((r, i) => {
      const n = i + 1
      const f = (k: string) => `reviews.${i}.${k}`
      if (!isPlainObject(r)) return add(`reviews.${i}`, `Review ${n} must be an object`)
      for (const k of Object.keys(r)) {
        if (!REVIEW_KEYS.includes(k)) add(f(k), `Review ${n}: "${k}" is not allowed. Use title, body, author, rating, verified.`)
      }
      if (!isText(r.title)) add(f('title'), `Review ${n}: title is required`)
      if (!isText(r.body)) add(f('body'), `Review ${n}: body is required`)
      if (!isText(r.author)) add(f('author'), `Review ${n}: author is required`)
      if (!(typeof r.rating === 'number' && Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5))
        add(f('rating'), `Review ${n}: rating must be a whole number from 1 to 5`)
      if (typeof r.verified !== 'boolean') add(f('verified'), `Review ${n}: verified must be true or false`)
    })
  }

  return issues
}

const SAMPLE_PRODUCT = {
  oem_ref: 'RE-0000000',
  name: 'Sample Oil Filter',
  subtitle: 'Genuine Royal Enfield spare part',
  description: 'A short description of the part and what it does.',
  price_inr: 250,
  mrp_inr: 300,
  category: { assembly: 'Engine' },
  fitment: { assembly: 'Engine', models: 'Classic 350, Bullet 350' },
  pricing: {},
  policy: { returns: '7 days' },
  images: ['https://example.com/photo.jpg'],
  compatibility: ['Classic 350', 'Bullet 350'],
  installation_steps: ['Drain the old oil.', 'Fit the new filter.'],
  box_contents: { items: ['1 x Oil filter'] },
  warranty: { period: '6 months' },
  reviews: [
    { title: 'Perfect fit', body: 'Fitted easily on my bike.', author: 'Arun K', rating: 5, verified: true },
    { title: 'Good quality', body: 'Feels genuine and well made.', author: 'Karthik R', rating: 4, verified: true },
    { title: 'Worth it', body: 'Delivery was quick and the part works well.', author: 'Suresh M', rating: 5, verified: false },
  ],
}

const SCHEMA_GUIDE: [string, string, string][] = [
  ['id', 'text', 'Optional (made for you if empty)'],
  ['oem_ref', 'text', 'Required'],
  ['name', 'text', 'Required'],
  ['subtitle', 'text', 'Optional'],
  ['description', 'text', 'Optional'],
  ['price_inr', 'number above 0', 'Required'],
  ['mrp_inr', 'number, not lower than price_inr', 'Optional'],
  ['category', 'object { }', 'Required'],
  ['fitment', 'object { }', 'Required'],
  ['pricing', 'object { }', 'Required'],
  ['policy', 'object { }', 'Required'],
  ['warranty', 'object { }', 'Required'],
  ['images', 'list of text links [ ]', 'Required'],
  ['compatibility', 'list of text [ ]', 'Required'],
  ['installation_steps', 'list of text [ ]', 'Required'],
  ['box_contents', '{ "items": [ ] }', 'Required'],
  ['reviews', 'exactly 3 × { title, body, author, rating 1–5, verified true/false }', 'Required'],
]

/* ------------------------------------------------------------------ */
/* Editor state (friendly form) <-> product row                        */
/* ------------------------------------------------------------------ */

type KVRow = { key: string; value: string; kind: 'string' | 'number' | 'boolean' }
type Review = { title: string; body: string; author: string; rating: number; verified: boolean }

type KVKey = (typeof OBJECT_FIELDS)[number]
type ListKey = 'images' | 'compatibility' | 'installation_steps' | 'box_items'
type RawField = KVKey | (typeof LIST_FIELDS)[number] | 'box_contents'

type EditorState = {
  id: string
  oem_ref: string
  name: string
  subtitle: string
  description: string
  price_inr: string
  mrp_inr: string
  images: string[]
  compatibility: string[]
  installation_steps: string[]
  box_items: string[]
  category: KVRow[]
  fitment: KVRow[]
  pricing: KVRow[]
  policy: KVRow[]
  warranty: KVRow[]
  reviews: Review[]
  // Fields whose saved data does not fit the simple editor are kept here as JSON text
  raw: Partial<Record<RawField, string>>
}

const blankReview = (): Review => ({ title: '', body: '', author: '', rating: 0, verified: false })
const blankReviews = () => Array.from({ length: REVIEW_COUNT }, blankReview)

function toReview(r: unknown): Review {
  const o = isPlainObject(r) ? r : {}
  const text = (...keys: string[]) => {
    for (const k of keys) if (typeof o[k] === 'string') return o[k] as string
    return ''
  }
  const rating = Number(o.rating)
  return {
    title: text('title'),
    body: text('body', 'text', 'comment', 'content'),
    author: text('author', 'name', 'user'),
    rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : 0,
    verified: o.verified === true,
  }
}

const toStrings = (v: unknown): string[] | null =>
  v == null ? [] : Array.isArray(v) && v.every((x) => typeof x === 'string') ? (v as string[]) : null

function toRows(v: unknown): KVRow[] | null {
  if (v == null) return []
  if (!isPlainObject(v)) return null
  const rows: KVRow[] = []
  for (const [key, val] of Object.entries(v)) {
    if (typeof val === 'string') rows.push({ key, value: val, kind: 'string' })
    else if (typeof val === 'number') rows.push({ key, value: String(val), kind: 'number' })
    else if (typeof val === 'boolean') rows.push({ key, value: String(val), kind: 'boolean' })
    else return null
  }
  return rows
}

function toEditor(p?: Product): EditorState {
  const raw: EditorState['raw'] = {}

  const list = (field: RawField, value: unknown): string[] => {
    const r = toStrings(value)
    if (r) return r
    raw[field] = JSON.stringify(value, null, 2)
    return []
  }
  const rows = (field: RawField, value: unknown): KVRow[] => {
    const r = toRows(value)
    if (r) return r
    raw[field] = JSON.stringify(value, null, 2)
    return []
  }

  let boxItems: string[] = []
  const box = p?.box_contents
  if (box != null) {
    const items = isPlainObject(box) && Object.keys(box).every((k) => k === 'items') ? toStrings(box.items) : null
    if (items) boxItems = items
    else raw.box_contents = JSON.stringify(box, null, 2)
  }

  const reviews = (Array.isArray(p?.reviews) ? (p!.reviews as unknown[]) : []).map(toReview)
  while (reviews.length < REVIEW_COUNT) reviews.push(blankReview())

  return {
    id: String(p?.id ?? ''),
    oem_ref: String(p?.oem_ref ?? ''),
    name: String(p?.name ?? ''),
    subtitle: String(p?.subtitle ?? ''),
    description: String(p?.description ?? ''),
    price_inr: String(p?.price_inr ?? ''),
    mrp_inr: String(p?.mrp_inr ?? ''),
    images: list('images', p?.images),
    compatibility: list('compatibility', p?.compatibility),
    installation_steps: list('installation_steps', p?.installation_steps),
    box_items: boxItems,
    category: rows('category', p?.category),
    fitment: rows('fitment', p?.fitment),
    pricing: rows('pricing', p?.pricing),
    policy: rows('policy', p?.policy),
    warranty: rows('warranty', p?.warranty),
    reviews,
    raw,
  }
}

function buildRow(s: EditorState): { row: Record<string, unknown>; issues: Issue[] } {
  const own: Issue[] = []
  const bad = (field: string, message: string) => own.push({ field, message })

  const row: Record<string, unknown> = {
    oem_ref: s.oem_ref.trim(),
    name: s.name.trim(),
    subtitle: s.subtitle.trim() || null,
    description: s.description.trim() || null,
    price_inr: s.price_inr.trim() === '' ? null : Number(s.price_inr),
    mrp_inr: s.mrp_inr.trim() === '' ? null : Number(s.mrp_inr),
  }

  const fromRaw = (field: RawField): boolean => {
    try {
      row[field] = JSON.parse(s.raw[field] as string)
      return true
    } catch {
      bad(field, `${LABELS[field]} is not valid JSON`)
      return false
    }
  }

  const strings = (items: string[]) => items.map((x) => x.trim()).filter(Boolean)

  for (const f of LIST_FIELDS) {
    if (s.raw[f] !== undefined) fromRaw(f)
    else row[f] = strings(s[f])
  }
  if (s.raw.box_contents !== undefined) fromRaw('box_contents')
  else row.box_contents = { items: strings(s.box_items) }

  for (const f of OBJECT_FIELDS) {
    if (s.raw[f] !== undefined) {
      fromRaw(f)
      continue
    }
    const obj: Record<string, unknown> = {}
    const seen = new Set<string>()
    for (const r of s[f]) {
      const k = r.key.trim()
      const v = r.value.trim()
      if (!k && !v) continue
      if (!k) {
        bad(f, `${LABELS[f]}: a value has no name`)
        continue
      }
      if (seen.has(k.toLowerCase())) {
        bad(f, `${LABELS[f]}: the name “${k}” is used twice`)
        continue
      }
      seen.add(k.toLowerCase())
      if (r.kind === 'number') {
        const n = Number(v)
        if (v === '' || !Number.isFinite(n)) bad(f, `${LABELS[f]}: “${k}” must be a number`)
        else obj[k] = n
      } else if (r.kind === 'boolean') {
        obj[k] = v === 'true'
      } else {
        if (v === '') bad(f, `${LABELS[f]}: fill in the value for “${k}”`)
        else obj[k] = v
      }
    }
    row[f] = obj
  }

  row.reviews = s.reviews.map((r) => ({
    body: r.body.trim(),
    title: r.title.trim(),
    author: r.author.trim(),
    rating: r.rating,
    verified: r.verified,
  }))

  const covered = (field: string) => own.some((o) => field === o.field || field.startsWith(`${o.field}.`))
  const issues = [...own, ...validateProduct(row).filter((i) => !covered(i.field))]
  return { row, issues }
}

/* ------------------------------------------------------------------ */
/* Part types and motorcycle models (same rules as /parts)             */
/* ------------------------------------------------------------------ */

type Part = { name: string; specLabel: string; fitmentLabel: string; assembly: string }

type SystemDef = { id: string; label: string; assemblyHints: string[]; keywords: string[] }

const SYSTEMS: SystemDef[] = [
  {
    id: 'engine',
    label: 'Engine & Filters',
    assemblyHints: ['engine'],
    keywords: [
      'engine', 'piston', 'cylinder head', 'cylinder barrel', 'cylinder kit', 'gasket', 'valve', 'tappet',
      'rocker', 'camshaft', 'crankshaft', 'crankcase', 'con rod', 'connecting rod', 'oil filter',
      'air filter', 'fuel filter', 'filter element', 'spark plug', 'clutch plate', 'clutch kit', 'clutch cover',
      'clutch housing', 'clutch assembly', 'kick start', 'kickstart', 'injector', 'carburetor', 'carburettor',
      'throttle body', 'fuel pump', 'oil pump', 'timing', 'tensioner', 'exhaust', 'silencer', 'muffler',
      'oil seal', 'breather', 'head bolt',
    ],
  },
  {
    id: 'brakes',
    label: 'Brakes & Hydraulics',
    assemblyHints: ['brake'],
    keywords: [
      'brake', 'caliper', 'disc', 'rotor', 'brake pad', 'pad', 'shoe', 'master cylinder', 'hydraulic', 'abs',
      'brake fluid', 'brake hose', 'brake lever', 'brake pedal',
    ],
  },
  {
    id: 'transmission',
    label: 'Chain & Sprockets',
    assemblyHints: ['transmission', 'chain', 'sprocket', 'gearbox'],
    keywords: [
      'chain', 'sprocket', 'gearbox', 'gear shifter', 'shifter', 'primary drive', 'drive belt',
      'rolon', 'x-ring', 'chain guard', 'chain adjuster', 'counter shaft', 'countershaft',
    ],
  },
  {
    id: 'electrical',
    label: 'Electrical & ECU',
    assemblyHints: ['electric', 'ecu', 'ignition', 'wiring'],
    keywords: [
      'ecu', 'sensor', 'ignition', 'coil', 'battery', 'wiring', 'harness', 'relay', 'fuse', 'switch',
      'bulb', 'headlamp', 'head lamp', 'headlight', 'tail lamp', 'taillight', 'indicator', 'horn', 'regulator',
      'rectifier', 'stator', 'alternator', 'starter', 'cdi', 'led', 'flasher', 'speedometer', 'console',
    ],
  },
  {
    id: 'suspension',
    label: 'Body & Chassis',
    assemblyHints: ['suspension', 'chassis', 'body', 'frame'],
    keywords: [
      'suspension', 'fork', 'shock', 'damper', 'swing arm', 'swingarm', 'frame', 'mudguard', 'fender',
      'fairing', 'fuel tank', 'seat', 'footrest', 'foot peg', 'footpeg', 'handlebar', 'mirror',
      'wheel', 'rim', 'spoke', 'tyre', 'tire', 'axle', 'crash guard',
      'engine guard', 'leg guard', 'sump guard', 'pipe guard', 'side box', 'grab rail',
    ],
  },
  {
    id: 'controls',
    label: 'Cables & Controls',
    assemblyHints: ['cable', 'controls'],
    keywords: [
      'clutch cable', 'throttle cable', 'speedo cable', 'speedometer cable', 'brake cable',
      'cable assembly', 'control cable', 'accelerator', 'lever', 'grip', 'choke', 'handlebar switch',
    ],
  },
]

const OTHER_SYSTEM = { id: 'other', label: 'Other' }
const ALL_SYSTEM_DEFS = [...SYSTEMS.map((s) => ({ id: s.id, label: s.label })), OTHER_SYSTEM]

const norm = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v)).toLowerCase()
const alnum = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

const wordRegexCache = new Map<string, RegExp>()
const hasWord = (text: string, kw: string) => {
  let re = wordRegexCache.get(kw)
  if (!re) {
    const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    re = new RegExp(`(^|[^a-z0-9])${esc}s?([^a-z0-9]|$)`, 'i')
    wordRegexCache.set(kw, re)
  }
  return re.test(text)
}

function classifySystem(p: Part): string {
  const assembly = norm(p.assembly)
  if (assembly) {
    const byAssembly = SYSTEMS.find((s) => s.assemblyHints.some((h) => assembly.includes(h)))
    if (byAssembly) return byAssembly.id
  }
  const text = `${norm(p.name)} ${norm(p.specLabel)}`
  let best = OTHER_SYSTEM.id
  let bestScore = 0
  for (const s of SYSTEMS) {
    let score = 0
    for (const k of s.keywords) if (hasWord(text, k)) score += k.length
    if (score > bestScore) {
      best = s.id
      bestScore = score
    }
  }
  return best
}

type ModelDef = { name: string; slug: string; word: string; num: string; family: '350' | '450' | '650' }

const MODEL_OPTIONS: ModelDef[] = [
  { name: 'Classic 350', slug: 'classic-350', word: 'classic', num: '350', family: '350' },
  { name: 'Bullet 350', slug: 'bullet-350', word: 'bullet', num: '350', family: '350' },
  { name: 'Hunter 350', slug: 'hunter-350', word: 'hunter', num: '350', family: '350' },
  { name: 'Meteor 350', slug: 'meteor-350', word: 'meteor', num: '350', family: '350' },
  { name: 'Himalayan 450', slug: 'himalayan-450', word: 'himalayan', num: '450', family: '450' },
  { name: 'Interceptor 650', slug: 'interceptor-650', word: 'interceptor', num: '650', family: '650' },
  { name: 'Continental GT 650', slug: 'continental-gt-650', word: 'continental', num: '650', family: '650' },
]

function matchesModel(p: Part, m: ModelDef): boolean {
  const text = `${norm(p.fitmentLabel)} ${norm(p.name)}`
  const namesAnyModel = MODEL_OPTIONS.some((o) => text.includes(o.word))

  const re = new RegExp(`${m.word}(?:\\s*(?:gt\\s*)?(\\d{3}))?`, 'g')
  let hit: RegExpExecArray | null
  while ((hit = re.exec(text))) {
    if (!hit[1] || hit[1] === m.num) return true
  }

  const fam = m.family
  if (fam === '350' && /(j[\s-]?series|all\s*350|350\s*cc|350cc|\b350\b)/.test(text)) {
    if (!/(classic|bullet|hunter|meteor)/.test(text)) return true
  }
  if (fam === '650' && /(650\s*twins?|all\s*650|650\s*cc|650cc|twins?[\s-]?engine|twins)/.test(text)) {
    if (!/(interceptor|continental)/.test(text)) return true
  }
  if (fam === '450' && /(all\s*450|450\s*cc|450cc|450\s*(platform|series))/.test(text)) return true

  if ((m.slug === 'classic-350' || m.slug === 'bullet-350') && /\buce\b/.test(text) && !namesAnyModel) return true

  if (/^\s*(fits\s+)?(genuine\s+)?royal enfield\s*$/.test(norm(p.fitmentLabel))) return true
  if (/(universal|all\s*(royal\s*enfield\s*)?(models|motorcycles|bikes))/.test(text)) return true

  return false
}

const asKnownModel = (slug: string | null | undefined) =>
  slug && MODEL_OPTIONS.some((m) => m.slug === slug) ? slug : 'all'

/* ------------------------------------------------------------------ */
/* Filters                                                             */
/* ------------------------------------------------------------------ */

const DISCOUNT_STEPS = [10, 20, 30, 40]

type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'discount'
const SORT_OPTIONS: SortOption[] = ['newest', 'price-asc', 'price-desc', 'discount']

type Filters = {
  system: string
  model: string
  disc: number
  max: number | null
  q: string
  sort: SortOption
  page: number
}

const DEFAULT_FILTERS: Filters = { system: 'all', model: 'all', disc: 0, max: null, q: '', sort: 'newest', page: 1 }

function parseFilters(sp: URLSearchParams): Filters {
  const system = sp.get('sys')
  const disc = Number(sp.get('disc'))
  const max = Number(sp.get('max'))
  const sort = sp.get('sort') as SortOption
  const page = Math.floor(Number(sp.get('page')))
  return {
    system: system && ALL_SYSTEM_DEFS.some((s) => s.id === system) ? system : 'all',
    model: asKnownModel(sp.get('model')),
    disc: DISCOUNT_STEPS.includes(disc) ? disc : 0,
    max: max > 0 ? max : null,
    q: sp.get('q') ?? '',
    sort: SORT_OPTIONS.includes(sort) ? sort : 'newest',
    page: page >= 1 ? page : 1,
  }
}

type Meta = {
  row: Product
  idx: number
  system: string
  models: string[]
  hay: string
  oemN: string
  nameL: string
  price: number
  mrp: number
  discountPct: number
}

// Collect every piece of text inside a JSON value (used to read fitment and compatibility)
function flattenText(v: unknown, depth = 0): string {
  if (v == null || depth > 5) return ''
  if (typeof v === 'string' || typeof v === 'number') return String(v)
  if (Array.isArray(v)) return v.map((x) => flattenText(x, depth + 1)).join(' ')
  if (typeof v === 'object') return Object.values(v as object).map((x) => flattenText(x, depth + 1)).join(' ')
  return ''
}

const pickString = (v: unknown, key: string): string =>
  v && typeof v === 'object' && !Array.isArray(v) && typeof (v as any)[key] === 'string' ? (v as any)[key] : ''

function buildMeta(row: Product, idx: number): Meta {
  const part: Part = {
    name: String(row.name ?? ''),
    specLabel: String(row.subtitle ?? ''),
    fitmentLabel: `${flattenText(row.fitment)} ${flattenText(row.compatibility)}`.trim(),
    assembly: pickString(row.fitment, 'assembly') || pickString(row.category, 'assembly'),
  }
  const price = typeof row.price_inr === 'number' ? row.price_inr : 0
  const mrp = typeof row.mrp_inr === 'number' ? row.mrp_inr : 0
  return {
    row,
    idx,
    system: classifySystem(part),
    models: MODEL_OPTIONS.filter((m) => matchesModel(part, m)).map((m) => m.slug),
    hay: `${part.name} ${row.oem_ref ?? ''} ${part.specLabel} ${part.fitmentLabel}`.toLowerCase(),
    oemN: alnum(String(row.oem_ref ?? '')),
    nameL: norm(part.name),
    price,
    mrp,
    discountPct: mrp > price && price > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0,
  }
}

type SkipGroup = 'system' | 'model'

/* ------------------------------------------------------------------ */
/* Images                                                              */
/* ------------------------------------------------------------------ */

const IMAGE_LIKE = /^(https?:)?\/\/|^data:image\/|^\/|\.(png|jpe?g|webp|avif|gif|svg)(\?.*)?$/i
const PREFERRED_KEYS = ['primary', 'main', 'cover', 'thumbnail', 'url', 'src', 'image', 'path']

// Finds the first image link anywhere inside the `images` value,
// whatever its shape (list of strings, list of objects, nested, or JSON saved as text).
function findImage(v: unknown, depth = 0): string | undefined {
  if (v == null || depth > 4) return undefined
  if (typeof v === 'string') {
    const s = v.trim()
    if (!s) return undefined
    if (s.startsWith('[') || s.startsWith('{')) {
      try {
        return findImage(JSON.parse(s), depth + 1)
      } catch {
        return undefined
      }
    }
    return IMAGE_LIKE.test(s) ? s : undefined
  }
  if (Array.isArray(v)) {
    for (const x of v) {
      const r = findImage(x, depth + 1)
      if (r) return r
    }
    return undefined
  }
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>
    for (const k of PREFERRED_KEYS) {
      if (k in o) {
        const r = findImage(o[k], depth + 1)
        if (r) return r
      }
    }
    for (const x of Object.values(o)) {
      const r = findImage(x, depth + 1)
      if (r) return r
    }
  }
  return undefined
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function getPageItems(current: number, total: number, siblings: number): (number | '…')[] {
  if (total <= 5 + siblings * 2) return Array.from({ length: total }, (_, i) => i + 1)
  const items: (number | '…')[] = [1]
  const start = Math.max(2, current - siblings)
  const end = Math.min(total - 1, current + siblings)
  if (start > 2) items.push('…')
  for (let n = start; n <= end; n++) items.push(n)
  if (end < total - 1) items.push('…')
  items.push(total)
  return items
}

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

// A textarea that grows to show all of its content (no inner scrolling, nothing hidden)
function AutoTextarea({ value, className = '', ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const fit = useCallback(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [])
  useIsoLayoutEffect(fit, [value, fit])
  useEffect(() => {
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [fit])
  return <textarea ref={ref} rows={1} value={value} className={`resize-none overflow-hidden ${className}`} {...rest} />
}

function NoticeLine({ notice }: { notice: Notice | null }) {
  if (!notice) return null
  const color = notice.tone === 'error' ? 'text-red-600' : notice.tone === 'ok' ? 'text-stock' : 'text-ink/80'
  return (
    <p role={notice.tone === 'error' ? 'alert' : 'status'} className={`text-[13.5px] ${color}`}>
      {notice.text}
    </p>
  )
}

/* ------------------------------------------------------------------ */
/* Product card (same design and size as the category card)            */
/* ------------------------------------------------------------------ */

function AdminProductCard({
  meta,
  imageSrc,
  pending,
  now,
  onEdit,
  onCopy,
  onDelete,
  onCancel,
}: {
  meta: Meta
  imageSrc?: string
  pending?: Pending
  now: number
  onEdit: () => void
  onCopy: () => void
  onDelete: () => void
  onCancel: () => void
}) {
  const { row, price, mrp, discountPct } = meta
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [imageSrc])

  const secondsLeft = pending ? Math.max(0, Math.ceil((pending.endsAt - now) / 1000)) : 0

  return (
    <article
      className={`card card-hover group flex min-w-0 overflow-hidden transition-opacity md:flex-col md:p-3 ${
        pending ? 'opacity-70' : ''
      }`}
    >
      {/* Image column: 42% on mobile, full width on md+ */}
      <div className="relative w-[42%] shrink-0 self-stretch border-r border-line/60 bg-white md:w-full md:self-auto md:rounded-control md:border-r-0">
        <div className="flex h-full min-h-[210px] w-full items-center justify-center overflow-hidden p-2 md:aspect-[5/4] md:min-h-0 md:rounded-control md:p-0">
          {imageSrc && !failed ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={imageSrc}
              alt={row.name}
              width={320}
              height={240}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className="h-full max-h-48 w-full object-contain md:max-h-none md:scale-[1.12]"
            />
          ) : (
            <PartOemBadge oem={row.oem_ref} name={row.name} />
          )}
        </div>
      </div>

      {/* Details column */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 md:gap-2 md:px-0.5 md:pb-0 md:pt-3">
        <p className="min-w-0 truncate text-[12px] font-semibold text-ink/70">#{row.oem_ref}</p>

        <h3 className="line-clamp-3 text-[15px] font-medium leading-5 text-ink md:line-clamp-2 md:text-[14.5px]">
          {row.name}
        </h3>

        {row.subtitle && <p className="line-clamp-2 text-[12.5px] leading-5 text-ink/60">{row.subtitle}</p>}

        <div className="mt-auto flex flex-col gap-3 pt-2 md:border-t md:border-line/70 md:pt-3">
          <div className="min-w-0">
            <span className="block font-price text-[22px] font-semibold leading-6 tracking-tight text-ink md:text-[20px]">
              {row.price_inr != null ? inr(price) : 'No price'}
            </span>
            {discountPct > 0 && (
              <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[12px]">
                <span className="font-price font-semibold text-ink/60 line-through">{inr(mrp)}</span>
                <span className="text-stock">{discountPct}% off</span>
              </p>
            )}
          </div>

          {pending ? (
            <div className="flex w-full items-center gap-2">
              <p className="min-w-0 flex-1 text-[12.5px] font-medium text-ink/80">
                {pending.kind === 'delete' ? 'Deleting' : 'Saving'} in {secondsLeft}s
              </p>
              <button
                onClick={onCancel}
                className="btn-secondary flex h-9 shrink-0 cursor-pointer items-center gap-1 px-3 text-[13px]"
              >
                <X className="size-3.5" />
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex w-full items-center gap-1.5">
              <button
                onClick={onEdit}
                className="btn-add min-h-9 flex-1 cursor-pointer justify-center max-md:rounded-full max-md:!py-1.5 max-md:text-[13px] md:min-h-10"
                aria-label={`Edit ${row.name}`}
              >
                <Pencil className="size-3.5" />
                <span>Edit</span>
              </button>
              <button
                onClick={onCopy}
                className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-control border border-line bg-canvas text-ink/70 transition-colors hover:border-ink hover:text-ink max-md:rounded-full md:size-10"
                aria-label={`Copy ${row.name}`}
                title="Copy as new product"
              >
                <Copy className="size-3.5" />
              </button>
              <button
                onClick={onDelete}
                className="flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-control border border-red-300 bg-canvas px-3 text-[13px] text-red-600 transition-colors hover:bg-red-600 hover:text-white max-md:rounded-full md:min-h-10"
                aria-label={`Delete ${row.name}`}
              >
                <Trash2 className="size-3.5" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

function ProductCardSkeleton() {
  return (
    <div className="card flex min-w-0 animate-pulse overflow-hidden md:flex-col md:p-3" aria-hidden>
      <div className="min-h-[210px] w-[42%] shrink-0 bg-well/70 md:aspect-[4/3] md:min-h-0 md:w-full md:rounded-control" />
      <div className="flex-1 space-y-2 p-3">
        <div className="h-3 w-1/3 rounded bg-well" />
        <div className="h-4 w-4/5 rounded bg-well" />
        <div className="h-3 w-2/3 rounded bg-well" />
        <div className="h-6 w-1/3 rounded bg-well" />
      </div>
    </div>
  )
}

function PageButtons({
  items,
  page,
  onPage,
}: {
  items: (number | '…')[]
  page: number
  onPage: (n: number) => void
}) {
  return (
    <div className="flex items-center gap-1">
      {items.map((n, i) =>
        n === '…' ? (
          <span key={`gap-${i}`} aria-hidden className="px-1 text-ink/50">
            …
          </span>
        ) : (
          <button
            key={n}
            onClick={() => onPage(n)}
            aria-label={`Page ${n}`}
            aria-current={page === n ? 'page' : undefined}
            className={`grid size-10 min-w-10 cursor-pointer place-items-center rounded-control text-[13px] transition-colors ${
              page === n
                ? 'bg-ink text-white'
                : 'border border-line bg-canvas text-ink/70 hover:border-ink hover:text-ink'
            }`}
          >
            {n}
          </button>
        )
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Add product dropdown                                                */
/* ------------------------------------------------------------------ */

function AddProductMenu({ onTable, onJson }: { onTable: () => void; onJson: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const item =
    'flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-well focus-visible:bg-well focus-visible:outline-none'

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="btn-primary flex h-11 cursor-pointer items-center gap-1.5 px-4 text-[13.5px]"
      >
        <Plus className="size-4" />
        Add product
        <ChevronDown className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={1.75} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-2 w-[19rem] overflow-hidden rounded-card border border-line bg-canvas shadow-lg"
        >
          <button
            role="menuitem"
            type="button"
            className={item}
            onClick={() => {
              setOpen(false)
              onTable()
            }}
          >
            <Table2 className="mt-0.5 size-5 shrink-0 text-heritage" strokeWidth={1.5} />
            <span>
              <span className="block text-[14px] font-medium text-ink">Add product as table</span>
              <span className="mt-0.5 block text-[12.5px] leading-5 text-ink/65">
                Fill in simple boxes, step by step. Best if you are new.
              </span>
            </span>
          </button>
          <button
            role="menuitem"
            type="button"
            className={`${item} border-t border-line/70`}
            onClick={() => {
              setOpen(false)
              onJson()
            }}
          >
            <FileJson className="mt-0.5 size-5 shrink-0 text-heritage" strokeWidth={1.5} />
            <span>
              <span className="block text-[14px] font-medium text-ink">Add product as JSON</span>
              <span className="mt-0.5 block text-[12.5px] leading-5 text-ink/65">
                Paste ready-made product data. It is checked before saving.
              </span>
            </span>
          </button>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Editor building blocks                                              */
/* ------------------------------------------------------------------ */

const titleInput =
  'w-full resize-none border-0 border-b-2 border-line bg-transparent px-0 pb-2 outline-none transition-colors placeholder:text-ink/30 focus:border-heritage disabled:text-ink/50'

const inputCls = 'field h-10 w-full min-w-0 rounded-control px-3 text-[14px]'

function StatusPill({ count }: { count: number }) {
  return count > 0 ? (
    <span className="flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[12px] font-medium text-amber-800">
      <AlertCircle className="size-3.5" strokeWidth={1.75} />
      {count} to fix
    </span>
  ) : (
    <span className="flex shrink-0 items-center gap-1 rounded-full border border-line bg-well px-2.5 py-1 text-[12px] font-medium text-stock">
      <Check className="size-3.5" strokeWidth={2} />
      Done
    </span>
  )
}

function Section({
  id,
  title,
  hint,
  issues,
  optional,
  children,
}: {
  id: string
  title: string
  hint: string
  issues: Issue[]
  optional?: boolean
  children: React.ReactNode
}) {
  return (
    <section id={id} className="scroll-mt-4 overflow-hidden rounded-card border border-line bg-canvas">
      <header className="flex items-start justify-between gap-3 border-b border-line/70 bg-well/40 px-5 py-4">
        <div className="min-w-0">
          <h2 className={`${DISPLAY_FONT} text-[19px] font-medium tracking-[-0.01em] text-ink`}>
            {title}
            {optional && <span className="ml-2 font-sans text-[12px] font-normal text-ink/55">Optional</span>}
          </h2>
          <p className="mt-1 text-[13px] leading-5 text-ink/65">{hint}</p>
        </div>
        <StatusPill count={issues.length} />
      </header>
      <div className="space-y-4 p-5">
        {issues.length > 0 && (
          <ul className="space-y-1 rounded-control border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900">
            {issues.map((i, n) => (
              <li key={n} className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
                <span>{i.message}</span>
              </li>
            ))}
          </ul>
        )}
        {children}
      </div>
    </section>
  )
}

function IconBtn({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-control border bg-canvas transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
        danger
          ? 'border-line text-ink/60 hover:border-red-300 hover:bg-red-50 hover:text-red-600'
          : 'border-line text-ink/60 hover:border-ink hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}

function AddRowButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-10 cursor-pointer items-center gap-1.5 rounded-control border border-dashed border-ink/30 px-3.5 text-[13.5px] text-ink/80 transition-colors hover:border-heritage hover:text-heritage"
    >
      <Plus className="size-4" strokeWidth={1.75} />
      {children}
    </button>
  )
}

function EmptyHint({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-control border border-dashed border-line px-3 py-4 text-center text-[13px] text-ink/60">
      {children}
    </p>
  )
}

function Thumb({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  return (
    <div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-control border border-line bg-white">
      {src && !failed ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
        />
      ) : (
        <span className="text-[9px] text-ink/40">No pic</span>
      )}
    </div>
  )
}

function StringListEditor({
  items,
  onChange,
  placeholder,
  addLabel,
  emptyText,
  numbered,
  multiline,
  resolveThumb,
}: {
  items: string[]
  onChange: (next: string[]) => void
  placeholder: string
  addLabel: string
  emptyText: string
  numbered?: boolean
  multiline?: boolean
  resolveThumb?: (raw: string) => string | undefined
}) {
  const setAt = (i: number, v: string) => onChange(items.map((x, j) => (j === i ? v : x)))
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= items.length) return
    const next = [...items]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  return (
    <div className="space-y-2">
      {items.length === 0 && <EmptyHint>{emptyText}</EmptyHint>}
      {items.map((it, i) => (
        <div key={i} className="flex items-start gap-2">
          {numbered && (
            <span className="mt-2 grid size-6 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-medium text-white">
              {i + 1}
            </span>
          )}
          {resolveThumb && <Thumb src={it.trim() ? resolveThumb(it.trim()) : undefined} />}
          {multiline ? (
            <AutoTextarea
              className="field min-h-10 w-full min-w-0 rounded-control px-3 py-2 text-[14px] leading-6"
              placeholder={placeholder}
              value={it}
              onChange={(e) => setAt(i, e.target.value)}
            />
          ) : (
            <input
              className={inputCls}
              placeholder={placeholder}
              value={it}
              onChange={(e) => setAt(i, e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
            />
          )}
          <div className="flex shrink-0 gap-1">
            <IconBtn label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>
              <ArrowUp className="size-4" strokeWidth={1.5} />
            </IconBtn>
            <IconBtn label="Move down" onClick={() => move(i, 1)} disabled={i === items.length - 1}>
              <ArrowDown className="size-4" strokeWidth={1.5} />
            </IconBtn>
            <IconBtn label="Remove" danger onClick={() => onChange(items.filter((_, j) => j !== i))}>
              <Trash2 className="size-4" strokeWidth={1.5} />
            </IconBtn>
          </div>
        </div>
      ))}
      <AddRowButton onClick={() => onChange([...items, ''])}>{addLabel}</AddRowButton>
    </div>
  )
}

function KeyValueEditor({
  rows,
  onChange,
  keyPlaceholder,
  valuePlaceholder,
}: {
  rows: KVRow[]
  onChange: (next: KVRow[]) => void
  keyPlaceholder: string
  valuePlaceholder: string
}) {
  const patch = (i: number, p: Partial<KVRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...p } : r)))

  return (
    <div className="space-y-2">
      {rows.length === 0 && <EmptyHint>Nothing added yet. Click the button below to add the first row.</EmptyHint>}
      {rows.length > 0 && (
        <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,3fr)_2.5rem] gap-2 px-0.5 text-[12px] font-medium text-ink/60 sm:grid">
          <span>Name</span>
          <span>Value</span>
          <span />
        </div>
      )}
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_2.5rem] gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_2.5rem]">
          <input
            className={`${inputCls} max-sm:col-span-1`}
            placeholder={keyPlaceholder}
            aria-label="Name"
            value={r.key}
            onChange={(e) => patch(i, { key: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          />
          <div className="max-sm:order-3 max-sm:col-span-2 sm:order-none">
            {r.kind === 'boolean' ? (
              <select
                className={`${inputCls} cursor-pointer`}
                aria-label="Value"
                value={r.value === 'true' ? 'true' : 'false'}
                onChange={(e) => patch(i, { value: e.target.value })}
              >
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            ) : (
              <input
                className={inputCls}
                placeholder={valuePlaceholder}
                aria-label="Value"
                inputMode={r.kind === 'number' ? 'decimal' : undefined}
                value={r.value}
                onChange={(e) => patch(i, { value: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
              />
            )}
          </div>
          <IconBtn label="Remove row" danger onClick={() => onChange(rows.filter((_, j) => j !== i))}>
            <Trash2 className="size-4" strokeWidth={1.5} />
          </IconBtn>
        </div>
      ))}
      <AddRowButton onClick={() => onChange([...rows, { key: '', value: '', kind: 'string' }])}>Add a row</AddRowButton>
    </div>
  )
}

function RawJsonBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  let problem: string | null = null
  try {
    JSON.parse(value)
  } catch {
    problem = 'Not valid JSON'
  }
  return (
    <div className="space-y-2">
      <p className="flex items-start gap-2 rounded-control bg-well px-3 py-2.5 text-[12.5px] leading-5 text-ink/75">
        <Info className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
        This part was saved in a special format, so it is shown as JSON. Change it carefully, or ask a developer.
      </p>
      <AutoTextarea
        className="field w-full rounded-control p-3 font-mono text-[12.5px] leading-5"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <p className={`text-[12.5px] ${problem ? 'text-red-600' : 'text-stock'}`}>{problem ?? 'Valid JSON'}</p>
    </div>
  )
}

function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onClick={() => onChange(n)}
          className="grid size-9 cursor-pointer place-items-center rounded-control transition-colors hover:bg-well"
        >
          <Star
            className={`size-5 ${n <= value ? 'fill-heritage text-heritage' : 'text-ink/25'}`}
            strokeWidth={1.5}
          />
        </button>
      ))}
      <span className="ml-1 text-[12.5px] text-ink/60">{value ? `${value} out of 5` : 'Pick a rating'}</span>
    </div>
  )
}

function ReviewsEditor({
  reviews,
  issues,
  onChange,
}: {
  reviews: Review[]
  issues: Issue[]
  onChange: (next: Review[]) => void
}) {
  const patch = (i: number, p: Partial<Review>) => onChange(reviews.map((r, j) => (j === i ? { ...r, ...p } : r)))
  const has = (i: number, k: string) => issues.some((x) => x.field === `reviews.${i}.${k}`)
  const cls = (i: number, k: string) => `${has(i, k) ? '!border-amber-400' : ''}`

  return (
    <div className="grid gap-4 xl:grid-cols-1">
      {reviews.map((r, i) => {
        const reviewIssues = issues.filter((x) => x.field.startsWith(`reviews.${i}`))
        return (
          <div key={i} className="space-y-3 rounded-card border border-line bg-canvas p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 text-[14px] font-medium text-ink">
                <span className="grid size-6 place-items-center rounded-full bg-ink text-[12px] text-white">{i + 1}</span>
                Review {i + 1}
              </h3>
              <div className="flex items-center gap-2">
                {reviewIssues.length === 0 ? (
                  <span className="flex items-center gap-1 text-[12.5px] text-stock">
                    <Check className="size-3.5" strokeWidth={2} /> Complete
                  </span>
                ) : (
                  <span className="text-[12.5px] text-amber-800">{reviewIssues.length} to fix</span>
                )}
                {reviews.length > REVIEW_COUNT && (
                  <IconBtn label={`Remove review ${i + 1}`} danger onClick={() => onChange(reviews.filter((_, j) => j !== i))}>
                    <Trash2 className="size-4" strokeWidth={1.5} />
                  </IconBtn>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[13px] font-medium text-ink/75">Title</span>
                <input
                  className={`${inputCls} ${cls(i, 'title')}`}
                  placeholder="e.g. Perfect fit"
                  value={r.title}
                  onChange={(e) => patch(i, { title: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[13px] font-medium text-ink/75">Author</span>
                <input
                  className={`${inputCls} ${cls(i, 'author')}`}
                  placeholder="e.g. Arun K"
                  value={r.author}
                  onChange={(e) => patch(i, { author: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1 block text-[13px] font-medium text-ink/75">Review text</span>
              <AutoTextarea
                className={`field min-h-[5rem] w-full rounded-control px-3 py-2 text-[14px] leading-6 ${cls(i, 'body')}`}
                placeholder="What did the customer say about this part?"
                value={r.body}
                onChange={(e) => patch(i, { body: e.target.value })}
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="mb-0.5 block text-[13px] font-medium text-ink/75">Rating</span>
                <StarPicker value={r.rating} onChange={(n) => patch(i, { rating: n })} />
              </div>
              <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-control border border-line px-3 text-[13.5px] text-ink/80">
                <input
                  type="checkbox"
                  checked={r.verified}
                  onChange={(e) => patch(i, { verified: e.target.checked })}
                  className="size-4 cursor-pointer accent-heritage"
                />
                Verified buyer
              </label>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Checklist({ issues, onGo }: { issues: Issue[]; onGo: (field: string) => void }) {
  return (
    <div className="rounded-card border border-line bg-canvas p-4">
      <h2 className="text-[15px] font-medium text-ink">Before you save</h2>
      {issues.length === 0 ? (
        <p className="mt-2 flex items-start gap-2 text-[13.5px] text-stock">
          <Check className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
          Everything looks good. You can save now.
        </p>
      ) : (
        <>
          <p className="mt-1 text-[12.5px] text-ink/65">Fix these to turn on the Save button. Tap one to jump to it.</p>
          <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">
            {issues.map((i, n) => (
              <li key={n}>
                <button
                  type="button"
                  onClick={() => onGo(i.field)}
                  className="flex w-full cursor-pointer items-start gap-2 rounded-control px-2 py-1.5 text-left text-[13px] text-ink/85 transition-colors hover:bg-amber-50"
                >
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-amber-600" strokeWidth={1.75} />
                  <span>{i.message}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Edit page (table mode)                                              */
/* ------------------------------------------------------------------ */

const LIST_SECTIONS: {
  key: ListKey
  raw: RawField
  root: string
  title: string
  hint: string
  placeholder: string
  addLabel: string
  emptyText: string
  numbered?: boolean
  multiline?: boolean
  thumbs?: boolean
}[] = [
  {
    key: 'images',
    raw: 'images',
    root: 'images',
    title: 'Images',
    hint: 'Paste a link to each photo. The first one is the main picture customers see.',
    placeholder: 'https://… or products/photo.webp',
    addLabel: 'Add an image',
    emptyText: 'No images yet. Add at least one so customers can see the part.',
    thumbs: true,
  },
  {
    key: 'compatibility',
    raw: 'compatibility',
    root: 'compatibility',
    title: 'Compatible motorcycles',
    hint: 'Which bikes does this part fit? Add one bike per row. This decides where it shows in the Motorcycle filter.',
    placeholder: 'e.g. Classic 350',
    addLabel: 'Add a motorcycle',
    emptyText: 'No motorcycles added yet.',
  },
  {
    key: 'installation_steps',
    raw: 'installation_steps',
    root: 'installation_steps',
    title: 'Installation steps',
    hint: 'How is this part fitted? Write one step per row, in order.',
    placeholder: 'e.g. Remove the old filter',
    addLabel: 'Add a step',
    emptyText: 'No steps yet.',
    numbered: true,
    multiline: true,
  },
  {
    key: 'box_items',
    raw: 'box_contents',
    root: 'box_contents',
    title: 'What’s in the box',
    hint: 'List everything the customer receives, one item per row.',
    placeholder: 'e.g. 1 x Oil filter',
    addLabel: 'Add an item',
    emptyText: 'Nothing listed yet.',
  },
]

const KV_SECTIONS: { key: KVKey; hint: string; keyPh: string; valPh: string }[] = [
  {
    key: 'category',
    hint: 'Facts that group this part. Tip: add a row named “assembly” with a value like Engine or Brake so it lands in the right Part type.',
    keyPh: 'e.g. assembly',
    valPh: 'e.g. Engine',
  },
  {
    key: 'fitment',
    hint: 'Extra fitting facts, like the assembly or the model years. Tip: a row named “assembly” also decides the Part type.',
    keyPh: 'e.g. models',
    valPh: 'e.g. Classic 350 (2021 onwards)',
  },
  { key: 'pricing', hint: 'Any other price facts, like GST or pack size. Fine to leave empty.', keyPh: 'e.g. gst', valPh: 'e.g. 18%' },
  { key: 'policy', hint: 'Return and exchange rules for this part. Fine to leave empty.', keyPh: 'e.g. returns', valPh: 'e.g. 7 days' },
  { key: 'warranty', hint: 'Warranty details. Fine to leave empty.', keyPh: 'e.g. period', valPh: 'e.g. 6 months' },
]

function ProductEditor({
  form,
  editingId,
  notice,
  resolveImage,
  adminHref,
  homeHref,
  onChange,
  onSubmit,
  onCancel,
}: {
  form: EditorState
  editingId: string | null
  notice: Notice | null
  resolveImage: (raw?: string) => string | undefined
  adminHref: string
  homeHref: string
  onChange: (patch: Partial<EditorState>) => void
  onSubmit: (e: React.FormEvent) => void
  onCancel: () => void
}) {
  const isEdit = editingId !== null
  const { row, issues } = useMemo(() => buildRow(form), [form])
  const imageSrc = resolveImage(findImage(row.images))
  const [imgFailed, setImgFailed] = useState(false)
  useEffect(() => setImgFailed(false), [imageSrc])

  const price = Number(form.price_inr)
  const mrp = Number(form.mrp_inr)
  const off =
    form.price_inr.trim() && form.mrp_inr.trim() && price > 0 && mrp > price
      ? Math.round(((mrp - price) / mrp) * 100)
      : 0

  const set = <K extends keyof EditorState>(k: K, v: EditorState[K]) => onChange({ [k]: v } as Partial<EditorState>)
  const setRaw = (k: RawField, v: string) => onChange({ raw: { ...form.raw, [k]: v } })
  const goTo = (field: string) =>
    document.getElementById(anchorOf(field))?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const ready = issues.length === 0
  const saveLabel = ready
    ? isEdit
      ? 'Save changes'
      : 'Save product'
    : `Fix ${issues.length} ${issues.length === 1 ? 'thing' : 'things'} to save`
  const completeReviews = form.reviews.filter((_, i) => !issues.some((x) => x.field.startsWith(`reviews.${i}`))).length

  const fieldHint = (field: string) => {
    const i = issues.find((x) => x.field === field)
    return i ? <p className="mt-1 text-[12.5px] text-amber-700">{i.message}</p> : null
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-[1280px] space-y-6 p-6 pb-28 lg:pb-6">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
        <Link
          href={adminHref}
          className="inline-flex min-h-10 items-center gap-2 text-[13.5px] text-ink/70 transition-colors hover:text-ink"
        >
          <ArrowLeft className="size-4" strokeWidth={1.5} />
          Back to admin menu
        </Link>
        <Link href={homeHref} className="btn-secondary inline-flex h-10 items-center gap-2 px-4 text-[13.5px]">
          <Home className="size-4" strokeWidth={1.5} />
          Home
        </Link>
      </div>

      {/* Friendly guide */}
      <div className="flex items-start gap-3 rounded-card border border-line bg-well/60 px-4 py-3">
        <Info className="mt-0.5 size-4 shrink-0 text-heritage" strokeWidth={1.75} />
        <p className="text-[13.5px] leading-6 text-ink/80">
          Fill in the boxes below. Each section shows <strong className="font-medium">Done</strong> when it is correct. The
          Save button turns on once everything is right. After you save, you have {SAVE_DELAY_S} seconds to cancel.
        </p>
      </div>

      {/* Title block */}
      <header id="sec-basics" className="scroll-mt-4 space-y-5">
        <p className="text-[13.5px] text-ink/60">{isEdit ? 'Editing product' : 'New product'}</p>

        <label className="block">
          <span className="mb-1 block text-[13px] font-medium text-ink/70">Product name</span>
          <AutoTextarea
            className={`${titleInput} ${DISPLAY_FONT} text-[36px] font-medium leading-[1.15] tracking-[-0.02em] text-ink`}
            placeholder="e.g. Oil Filter – Classic 350"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          />
          {fieldHint('name')}
        </label>

        <div className="grid gap-6 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[13px] font-medium text-ink/70">OEM ref (part number)</span>
            <input
              className={`${titleInput} text-[26px] font-semibold text-ink`}
              placeholder="e.g. 570192"
              value={form.oem_ref}
              onChange={(e) => set('oem_ref', e.target.value)}
            />
            {fieldHint('oem_ref')}
          </label>
          <label className="block">
            <span className="mb-1 block text-[13px] font-medium text-ink/70">
              ID {isEdit ? '(cannot be changed)' : '(leave blank to generate)'}
            </span>
            <input
              className={`${titleInput} font-mono text-[22px] text-ink`}
              placeholder="Auto-generated"
              disabled={isEdit}
              value={form.id}
              onChange={(e) => set('id', e.target.value)}
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-[13px] font-medium text-ink/70">Subtitle (optional)</span>
          <AutoTextarea
            className={`${titleInput} text-[18px] leading-7 text-ink/90`}
            placeholder="Short line under the name"
            value={form.subtitle}
            onChange={(e) => set('subtitle', e.target.value)}
          />
        </label>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Left: all the long content */}
        <div className="space-y-5">
          <Section
            id="sec-description"
            title="Description"
            hint="Explain what the part is and what it does, in plain words."
            issues={issuesFor(issues, 'description')}
            optional
          >
            <AutoTextarea
              className="field min-h-[7rem] w-full rounded-control p-3 text-[14.5px] leading-6"
              placeholder="Write a few sentences about this part…"
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
            />
          </Section>

          {LIST_SECTIONS.map((cfg) => (
            <Section
              key={cfg.key}
              id={`sec-${cfg.root}`}
              title={cfg.title}
              hint={cfg.hint}
              issues={issuesFor(issues, cfg.root)}
            >
              {form.raw[cfg.raw] !== undefined ? (
                <RawJsonBox value={form.raw[cfg.raw] as string} onChange={(v) => setRaw(cfg.raw, v)} />
              ) : (
                <StringListEditor
                  items={form[cfg.key]}
                  onChange={(next) => set(cfg.key, next)}
                  placeholder={cfg.placeholder}
                  addLabel={cfg.addLabel}
                  emptyText={cfg.emptyText}
                  numbered={cfg.numbered}
                  multiline={cfg.multiline}
                  resolveThumb={cfg.thumbs ? (raw) => resolveImage(raw) : undefined}
                />
              )}
            </Section>
          ))}

          <Section
            id="sec-reviews"
            title={`Customer reviews (${completeReviews} of ${REVIEW_COUNT} complete)`}
            hint={`Every product needs exactly ${REVIEW_COUNT} reviews. Fill in the title, review text, author and rating for each one.`}
            issues={issues.filter((i) => rootOf(i.field) === 'reviews' && i.field === 'reviews')}
          >
            <ReviewsEditor
              reviews={form.reviews}
              issues={issues.filter((i) => rootOf(i.field) === 'reviews')}
              onChange={(next) => set('reviews', next)}
            />
          </Section>

          {KV_SECTIONS.map((cfg) => (
            <Section
              key={cfg.key}
              id={`sec-${cfg.key}`}
              title={LABELS[cfg.key]}
              hint={cfg.hint}
              issues={issuesFor(issues, cfg.key)}
              optional
            >
              {form.raw[cfg.key] !== undefined ? (
                <RawJsonBox value={form.raw[cfg.key] as string} onChange={(v) => setRaw(cfg.key, v)} />
              ) : (
                <KeyValueEditor
                  rows={form[cfg.key]}
                  onChange={(next) => set(cfg.key, next)}
                  keyPlaceholder={cfg.keyPh}
                  valuePlaceholder={cfg.valPh}
                />
              )}
            </Section>
          ))}
        </div>

        {/* Right: image, prices, checklist, save */}
        <aside className="space-y-4 lg:sticky lg:top-4">
          <div className="rounded-card border border-line bg-canvas p-4">
            <div className="flex aspect-[5/4] items-center justify-center overflow-hidden rounded-control bg-white">
              {imageSrc && !imgFailed ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={imageSrc}
                  alt={form.name || 'Product image'}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <PartOemBadge oem={form.oem_ref} name={form.name} />
              )}
            </div>
            <p className="mt-2 text-[12.5px] text-ink/60">
              {imageSrc && !imgFailed ? 'This is the first image in your Images list.' : 'No picture to show yet. Add an image link.'}
            </p>
          </div>

          <div id="sec-price" className="scroll-mt-4 space-y-3 rounded-card border border-line bg-canvas p-4">
            <h2 className="text-[15px] font-medium text-ink">Price</h2>
            <label className="block">
              <span className="mb-1 block text-[13px] text-ink/70">Selling price (₹)</span>
              <input
                className="field h-12 w-full rounded-control px-3 font-price text-[20px] font-semibold"
                type="number"
                step="any"
                min="0"
                placeholder="0"
                value={form.price_inr}
                onChange={(e) => set('price_inr', e.target.value)}
              />
              {fieldHint('price_inr')}
            </label>
            <label className="block">
              <span className="mb-1 block text-[13px] text-ink/70">MRP (₹) (optional)</span>
              <input
                className="field h-12 w-full rounded-control px-3 font-price text-[20px] font-semibold"
                type="number"
                step="any"
                min="0"
                placeholder="0"
                value={form.mrp_inr}
                onChange={(e) => set('mrp_inr', e.target.value)}
              />
              {fieldHint('mrp_inr')}
            </label>
            {off > 0 && <p className="text-[13px] text-stock">Customers will see {off}% off.</p>}
          </div>

          <Checklist issues={issues} onGo={goTo} />

          <div className="space-y-3 rounded-card border border-line bg-canvas p-4">
            <NoticeLine notice={notice} />
            <button className="btn-primary h-12 w-full cursor-pointer text-[14px] disabled:cursor-not-allowed" disabled={!ready}>
              {saveLabel}
            </button>
            <p className="text-[12.5px] leading-5 text-ink/60">
              Your change is saved {SAVE_DELAY_S} seconds after you click Save. You can cancel before then.
            </p>
            <button type="button" onClick={onCancel} className="btn-secondary h-11 w-full cursor-pointer text-[13.5px]">
              Back to products
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile save bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-line bg-canvas p-3 lg:hidden">
        <p className={`min-w-0 flex-1 text-[12.5px] ${ready ? 'text-stock' : 'text-amber-800'}`}>
          {ready ? 'Everything looks good.' : `${issues.length} to fix before saving.`}
        </p>
        <button className="btn-primary h-11 shrink-0 cursor-pointer px-5 text-[13.5px] disabled:cursor-not-allowed" disabled={!ready}>
          {isEdit ? 'Save changes' : 'Save product'}
        </button>
      </div>
    </form>
  )
}

/* ------------------------------------------------------------------ */
/* Add product as JSON                                                 */
/* ------------------------------------------------------------------ */

function JsonImporter({
  text,
  notice,
  adminHref,
  homeHref,
  onChange,
  onSubmit,
  onCancel,
}: {
  text: string
  notice: Notice | null
  adminHref: string
  homeHref: string
  onChange: (v: string) => void
  onSubmit: (e: React.FormEvent) => void
  onCancel: () => void
}) {
  const [hint, setHint] = useState('')

  const result = useMemo(() => {
    if (text.trim() === '') return { state: 'empty' as const }
    try {
      const parsed = JSON.parse(text)
      return { state: 'parsed' as const, parsed, issues: validateProduct(parsed) }
    } catch (err) {
      return { state: 'syntax' as const, error: err instanceof Error ? err.message : 'Not valid JSON' }
    }
  }, [text])

  const valid = result.state === 'parsed' && result.issues.length === 0

  const paste = async () => {
    try {
      onChange(await navigator.clipboard.readText())
      setHint('')
    } catch {
      setHint('Your browser blocked clipboard access. Click inside the box and press Ctrl+V (or Cmd+V) instead.')
    }
  }

  const format = () => {
    if (result.state === 'parsed') onChange(JSON.stringify(result.parsed, null, 2))
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-[1280px] space-y-6 p-6">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
        <Link
          href={adminHref}
          className="inline-flex min-h-10 items-center gap-2 text-[13.5px] text-ink/70 transition-colors hover:text-ink"
        >
          <ArrowLeft className="size-4" strokeWidth={1.5} />
          Back to admin menu
        </Link>
        <Link href={homeHref} className="btn-secondary inline-flex h-10 items-center gap-2 px-4 text-[13.5px]">
          <Home className="size-4" strokeWidth={1.5} />
          Home
        </Link>
      </div>

      <header className="space-y-2">
        <p className="text-[13.5px] text-ink/60">New product</p>
        <h1 className={`${DISPLAY_FONT} text-[32px] font-medium leading-[1.15] tracking-[-0.02em] text-ink`}>
          Add product as JSON
        </h1>
        <p className="max-w-[70ch] text-[14.5px] leading-6 text-ink/70">
          Paste the product data below. It is checked against the product format as you type. The product can only be
          added when everything matches, and you get {SAVE_DELAY_S} seconds to cancel after clicking Add.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={paste}
              className="btn-secondary flex h-10 cursor-pointer items-center gap-1.5 px-3.5 text-[13.5px]"
            >
              <ClipboardPaste className="size-4" strokeWidth={1.5} />
              Paste from clipboard
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(JSON.stringify(SAMPLE_PRODUCT, null, 2))
                setHint('')
              }}
              className="btn-secondary flex h-10 cursor-pointer items-center gap-1.5 px-3.5 text-[13.5px]"
            >
              <FileJson className="size-4" strokeWidth={1.5} />
              Use example
            </button>
            <button
              type="button"
              onClick={format}
              disabled={result.state !== 'parsed'}
              className="btn-secondary h-10 cursor-pointer px-3.5 text-[13.5px] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Tidy up
            </button>
            <button
              type="button"
              onClick={() => onChange('')}
              disabled={text === ''}
              className="h-10 cursor-pointer px-2 text-[13px] text-ink/65 underline decoration-heritage underline-offset-4 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              Clear
            </button>
          </div>
          {hint && <p className="text-[12.5px] text-amber-800">{hint}</p>}

          <textarea
            value={text}
            onChange={(e) => onChange(e.target.value)}
            spellCheck={false}
            aria-label="Product JSON"
            placeholder={'{\n  "oem_ref": "…",\n  "name": "…",\n  …\n}\n\nPaste your product JSON here, or click “Use example” to see the format.'}
            className="field min-h-[28rem] w-full resize-y rounded-control p-4 font-mono text-[12.5px] leading-5"
          />
        </section>

        <aside className="space-y-4 lg:sticky lg:top-4">
          <div className="rounded-card border border-line bg-canvas p-4">
            <h2 className="text-[15px] font-medium text-ink">Check</h2>

            {result.state === 'empty' && (
              <p className="mt-2 text-[13.5px] leading-6 text-ink/65">
                Nothing pasted yet. Paste your JSON, or click “Use example” to start from a ready-made product.
              </p>
            )}

            {result.state === 'syntax' && (
              <div className="mt-2 space-y-1 text-[13.5px]">
                <p className="flex items-start gap-2 text-red-600">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
                  This is not valid JSON.
                </p>
                <p className="rounded-control bg-well px-3 py-2 font-mono text-[12px] leading-5 text-ink/75">
                  {result.error}
                </p>
                <p className="text-[12.5px] leading-5 text-ink/60">
                  Common causes: a missing comma, a missing quote, or text copied with extra characters.
                </p>
              </div>
            )}

            {result.state === 'parsed' && result.issues.length === 0 && (
              <p className="mt-2 flex items-start gap-2 text-[13.5px] text-stock">
                <Check className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
                Matches the product format. You can add it now.
              </p>
            )}

            {result.state === 'parsed' && result.issues.length > 0 && (
              <>
                <p className="mt-1 text-[12.5px] text-ink/65">
                  {result.issues.length} {result.issues.length === 1 ? 'problem' : 'problems'} to fix:
                </p>
                <ul className="mt-2 max-h-80 space-y-2 overflow-y-auto">
                  {result.issues.map((i, n) => (
                    <li key={n} className="flex items-start gap-2 text-[13px] text-ink/85">
                      <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-amber-600" strokeWidth={1.75} />
                      <span>
                        <code className="rounded bg-well px-1 py-0.5 font-mono text-[11.5px]">{pathOf(i.field)}</code>{' '}
                        {i.message}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="space-y-3 rounded-card border border-line bg-canvas p-4">
            <NoticeLine notice={notice} />
            <button className="btn-primary h-12 w-full cursor-pointer text-[14px] disabled:cursor-not-allowed" disabled={!valid}>
              {valid ? 'Add product' : 'Fix the problems to add'}
            </button>
            <p className="text-[12.5px] leading-5 text-ink/60">
              The product is added {SAVE_DELAY_S} seconds after you click. You can cancel before then.
            </p>
            <button type="button" onClick={onCancel} className="btn-secondary h-11 w-full cursor-pointer text-[13.5px]">
              Back to products
            </button>
          </div>

          <details className="rounded-card border border-line bg-canvas p-4 text-[13px]">
            <summary className="cursor-pointer text-[14px] font-medium text-ink">Field guide</summary>
            <div className="mt-3 space-y-2">
              {SCHEMA_GUIDE.map(([name, type, need]) => (
                <div key={name} className="border-b border-line/60 pb-2 last:border-0 last:pb-0">
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <code className="font-mono text-[12px] font-semibold text-ink">{name}</code>
                    <span className="text-[11.5px] text-ink/55">{need}</span>
                  </p>
                  <p className="text-[12.5px] leading-5 text-ink/70">{type}</p>
                </div>
              ))}
            </div>
          </details>
        </aside>
      </div>
    </form>
  )
}

/* ------------------------------------------------------------------ */
/* Countdown tray                                                      */
/* ------------------------------------------------------------------ */

const KIND_LABEL: Record<Pending['kind'], string> = {
  delete: 'Deleting',
  update: 'Saving changes to',
  create: 'Adding',
}

function PendingTray({
  pending,
  now,
  onCancel,
}: {
  pending: Pending[]
  now: number
  onCancel: (key: string) => void
}) {
  if (pending.length === 0) return null

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-stretch gap-2 p-3 sm:items-end"
      aria-live="polite"
    >
      {pending.map((p) => {
        const msLeft = Math.max(0, p.endsAt - now)
        const secondsLeft = Math.ceil(msLeft / 1000)
        const pct = Math.min(100, (msLeft / p.totalMs) * 100)
        const isDelete = p.kind === 'delete'

        return (
          <div
            key={p.key}
            role="status"
            className="pointer-events-auto relative w-full overflow-hidden rounded-card border border-line bg-canvas shadow-lg sm:w-[22rem]"
          >
            <div className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-medium text-ink">
                  {KIND_LABEL[p.kind]} in {secondsLeft}s
                </p>
                <p className="truncate text-[12.5px] text-ink/70">{p.name}</p>
              </div>
              <button
                onClick={() => onCancel(p.key)}
                className="btn-secondary flex h-10 shrink-0 cursor-pointer items-center gap-1.5 px-3 text-[13px]"
              >
                <X className="size-3.5" />
                Cancel
              </button>
            </div>
            <div className="h-1 w-full bg-well" aria-hidden>
              <div
                className={`h-full transition-[width] duration-300 ease-linear ${isDelete ? 'bg-red-600' : 'bg-heritage'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Manager                                                             */
/* ------------------------------------------------------------------ */

export default function ProductManager({
  homeHref = '/',
  adminHref = '/admin',
}: {
  homeHref?: string
  adminHref?: string
}) {
  const [supabase] = useState(() => createClient())
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [f, setF] = useState<Filters>(DEFAULT_FILTERS)
  const [hydrated, setHydrated] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [form, setForm] = useState<EditorState | null>(null)
  const [jsonDraft, setJsonDraft] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)

  const gridRef = useRef<HTMLDivElement>(null)

  const say = useCallback((text: string, tone: Notice['tone'] = 'error') => setNotice({ text, tone }), [])

  // delayed actions (every save, add and delete waits 20s so it can be cancelled)
  const [pending, setPending] = useState<Pending[]>([])
  const [now, setNow] = useState(() => Date.now())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const editorOpen = useRef(false)
  editorOpen.current = form !== null || jsonDraft !== null

  useEffect(() => {
    document.title = ADMIN_TITLE
  }, [])

  // Any filter change goes back to page 1, unless the change is the page itself
  const update = useCallback((patch: Partial<Filters>) => {
    setF((prev) => ({ ...prev, page: 1, ...patch }))
  }, [])

  /* ---------- Load every product once, then filter in the browser (like /parts) ---------- */

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const all: Product[] = []
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase
          .from('products')
          .select(SUMMARY_COLUMNS)
          .order('created_at', { ascending: false })
          .order('id')
          .range(from, from + 999)
        if (cancelled) return
        if (error) {
          say(error.message)
          break
        }
        const rows = (data ?? []) as unknown as Product[]
        all.push(...rows)
        if (rows.length < 1000) break
      }
      if (!cancelled) {
        setProducts(all)
        setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [supabase, say])

  // refresh one product in the list after it was saved
  const refreshOne = useCallback(
    async (id: string) => {
      const { data } = await supabase.from('products').select(SUMMARY_COLUMNS).eq('id', id).single()
      if (!data) return
      const row = data as unknown as Product
      setProducts((list) => (list.some((p) => p.id === id) ? list.map((p) => (p.id === id ? row : p)) : [row, ...list]))
    },
    [supabase]
  )

  const resolveImage = useCallback(
    (raw?: string) => {
      if (!raw) return undefined
      if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:') || raw.startsWith('/')) return raw
      if (!IMAGE_BUCKET) return `/${raw}`
      return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(raw).data.publicUrl
    },
    [supabase]
  )

  /* ---------- URL <-> filters ---------- */

  useEffect(() => {
    setF(parseFilters(new URLSearchParams(window.location.search)))
    setHydrated(true)
  }, [])

  const metas = useMemo(() => products.map((row, idx) => buildMeta(row, idx)), [products])
  const unknownFitCount = useMemo(() => metas.filter((m) => m.models.length === 0).length, [metas])

  const { priceFloor, priceCeil } = useMemo(() => {
    const prices = metas.filter((m) => m.row.price_inr != null).map((m) => m.price).sort((a, b) => a - b)
    if (prices.length === 0) return { priceFloor: 0, priceCeil: 0 }
    const p95 = prices[Math.floor(0.95 * (prices.length - 1))]
    return {
      priceFloor: Math.floor(prices[0] / PRICE_STEP) * PRICE_STEP,
      priceCeil: Math.max(Math.ceil(p95 / PRICE_STEP) * PRICE_STEP, PRICE_STEP),
    }
  }, [metas])

  const priceActive = f.max !== null && f.max < priceCeil
  const priceValue = f.max === null ? priceCeil : Math.min(f.max, priceCeil)

  const deferredQ = useDeferredValue(f.q)
  const tokens = useMemo(
    () =>
      deferredQ
        .toLowerCase()
        .split(/\s+/)
        .map((t) => t.replace(/^#/, ''))
        .filter(Boolean),
    [deferredQ]
  )

  const passes = useCallback(
    (m: Meta, skip?: SkipGroup) => {
      if (skip !== 'system' && f.system !== 'all' && m.system !== f.system) return false
      if (skip !== 'model' && f.model !== 'all' && !m.models.includes(f.model)) return false
      if (f.disc > 0 && m.discountPct < f.disc) return false
      if (priceActive && m.price > (f.max as number)) return false
      if (tokens.length > 0) {
        const ok = tokens.every((t) => {
          if (m.hay.includes(t)) return true
          const tn = alnum(t)
          return tn.length >= 3 && m.oemN.includes(tn)
        })
        if (!ok) return false
      }
      return true
    },
    [f.system, f.model, f.disc, f.max, priceActive, tokens]
  )

  const filteredMetas = useMemo(() => metas.filter((m) => passes(m)), [metas, passes])

  const systemTabs = useMemo(() => {
    const base = metas.filter((m) => passes(m, 'system'))
    const tabs = ALL_SYSTEM_DEFS.map((s) => ({
      id: s.id,
      label: s.label,
      count: base.filter((m) => m.system === s.id).length,
      total: metas.filter((m) => m.system === s.id).length,
    })).filter((s) => s.total > 0)
    return [{ id: 'all', label: 'All Parts', count: base.length, total: metas.length }, ...tabs]
  }, [metas, passes])

  const modelCounts = useMemo(() => {
    const base = metas.filter((m) => passes(m, 'model'))
    const rows = MODEL_OPTIONS.map((mo) => ({
      slug: mo.slug,
      name: mo.name,
      count: base.filter((m) => m.models.includes(mo.slug)).length,
      total: metas.filter((m) => m.models.includes(mo.slug)).length,
    })).filter((mo) => mo.total > 0)
    return [{ slug: 'all', name: 'All motorcycles', count: base.length, total: metas.length }, ...rows]
  }, [metas, passes])

  const sortedMetas = useMemo(() => {
    const list = [...filteredMetas]
    const byName = (a: Meta, b: Meta) => a.nameL.localeCompare(b.nameL)
    if (f.sort === 'price-asc') list.sort((a, b) => a.price - b.price || byName(a, b))
    else if (f.sort === 'price-desc') list.sort((a, b) => b.price - a.price || byName(a, b))
    else if (f.sort === 'discount') list.sort((a, b) => b.discountPct - a.discountPct || byName(a, b))
    else if (tokens.length > 0) {
      const q = tokens.join(' ')
      const qn = alnum(q)
      const score = (m: Meta) => {
        let s = 0
        if (qn.length >= 3 && m.oemN === qn) s += 10
        else if (qn.length >= 3 && m.oemN.startsWith(qn)) s += 6
        else if (qn.length >= 3 && m.oemN.includes(qn)) s += 4
        if (m.nameL.includes(q)) s += 3
        for (const t of tokens) if (m.nameL.includes(t)) s += 1
        return s
      }
      list.sort((a, b) => score(b) - score(a) || a.idx - b.idx)
    }
    return list
  }, [filteredMetas, f.sort, tokens])

  const totalPages = Math.max(1, Math.ceil(sortedMetas.length / PAGE_SIZE))
  const page = Math.min(f.page, totalPages)
  const pagedMetas = useMemo(() => sortedMetas.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [sortedMetas, page])

  // keep the URL in sync (no navigation, no history entries)
  useEffect(() => {
    if (!hydrated) return
    const params = new URLSearchParams(window.location.search)
    const setOrDelete = (key: string, value: string | null) => (value ? params.set(key, value) : params.delete(key))
    setOrDelete('sys', f.system !== 'all' ? f.system : null)
    setOrDelete('model', f.model !== 'all' ? f.model : null)
    setOrDelete('disc', f.disc > 0 ? String(f.disc) : null)
    setOrDelete('max', priceActive ? String(f.max) : null)
    setOrDelete('q', f.q.trim() || null)
    setOrDelete('sort', f.sort !== 'newest' ? f.sort : null)
    setOrDelete('page', page > 1 ? String(page) : null)
    const qs = params.toString()
    const url = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`
    window.history.replaceState(window.history.state, '', url)
  }, [hydrated, f, priceActive, page])

  const goToPage = (target: number) => {
    const next = Math.min(Math.max(1, Math.floor(target) || 1), totalPages)
    if (next === page) return
    update({ page: next })
    gridRef.current?.scrollIntoView({ block: 'start' })
  }

  const resetFilters = () => setF((prev) => ({ ...DEFAULT_FILTERS, sort: prev.sort }))

  /* ---------- Countdown logic ---------- */

  useEffect(() => {
    if (pending.length === 0) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [pending.length])

  useEffect(() => {
    if (pending.length === 0) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [pending.length])

  useEffect(() => {
    const map = timers.current
    return () => map.forEach((t) => clearTimeout(t))
  }, [])

  function schedule(
    kind: Pending['kind'],
    productId: string,
    name: string,
    seconds: number,
    run: () => Promise<void>,
    restore?: () => void
  ): boolean {
    const key = `${kind}:${productId}`
    if (timers.current.has(key)) {
      say('This product already has a change waiting. Cancel it or wait for it to finish.', 'info')
      return false
    }
    const totalMs = seconds * 1000
    const startedAt = Date.now()

    setNow(startedAt)
    setPending((list) => [...list, { key, kind, productId, name, totalMs, endsAt: startedAt + totalMs, restore }])
    timers.current.set(
      key,
      setTimeout(async () => {
        timers.current.delete(key)
        setPending((list) => list.filter((p) => p.key !== key))
        await run()
      }, totalMs)
    )
    return true
  }

  function cancel(key: string) {
    const timer = timers.current.get(key)
    if (timer) clearTimeout(timer)
    timers.current.delete(key)
    const item = pending.find((p) => p.key === key)
    setPending((list) => list.filter((p) => p.key !== key))
    item?.restore?.()
    say(item?.kind === 'delete' ? 'Delete cancelled' : item?.kind === 'create' ? 'Add cancelled' : 'Update cancelled', 'info')
  }

  /* ---------- Open / close editors ---------- */

  function open(next: EditorState, id: string | null) {
    setForm(next)
    setJsonDraft(null)
    setEditingId(id)
    setNotice(null)
    window.scrollTo({ top: 0 })
  }

  function openJson() {
    setForm(null)
    setEditingId(null)
    setJsonDraft('')
    setNotice(null)
    window.scrollTo({ top: 0 })
  }

  function closeForm() {
    setForm(null)
    setJsonDraft(null)
    setEditingId(null)
    setNotice(null)
  }

  async function edit(id: string, copy = false) {
    const { data, error } = await supabase.from('products').select('*').eq('id', id).single()
    if (error) return say(error.message)
    const state = toEditor(data)
    if (copy) open({ ...state, id: '', reviews: blankReviews() }, null)
    else open(state, id)
  }

  /* ---------- Save / add / delete (all delayed) ---------- */

  async function insertProduct(id: string, row: Record<string, unknown>) {
    const { data, error } = await supabase
      .from('products')
      .insert({ ...row, id, updated_at: new Date().toISOString() })
      .select('id')
    if (error) return say(error.message)
    if (!data?.length) return say('Nothing was saved. Check your admin access.')
    say('Saved', 'ok')
    refreshOne(id)
  }

  function save(e: React.FormEvent) {
    e.preventDefault()
    if (!form) return

    const { row, issues } = buildRow(form)
    if (issues.length > 0) {
      return say(`Please fix ${issues.length} ${issues.length === 1 ? 'thing' : 'things'} before saving.`)
    }
    const name = String(row.name)
    const snapshot = form

    // Editing: wait 20 seconds so the change can still be cancelled
    if (editingId !== null) {
      const id = editingId
      const ok = schedule(
        'update',
        id,
        name,
        SAVE_DELAY_S,
        async () => {
          const { data, error } = await supabase
            .from('products')
            .update({ ...row, updated_at: new Date().toISOString() })
            .eq('id', id)
            .select('id')
          if (error) return say(error.message)
          if (!data?.length) return say('Nothing was saved. Check your admin access.')
          say('Saved', 'ok')
          refreshOne(id)
        },
        // cancelling brings the form back with the edits intact
        () => {
          if (editorOpen.current) return
          setForm(snapshot)
          setEditingId(id)
        }
      )
      if (ok) closeForm()
      return
    }

    // New product or copy: also waits 20 seconds
    const newId = form.id.trim() || crypto.randomUUID()
    const ok = schedule(
      'create',
      newId,
      name,
      SAVE_DELAY_S,
      () => insertProduct(newId, row),
      () => {
        if (editorOpen.current) return
        setForm(snapshot)
        setEditingId(null)
      }
    )
    if (ok) closeForm()
  }

  function submitJson(e: React.FormEvent) {
    e.preventDefault()
    if (jsonDraft === null) return

    let parsed: unknown
    try {
      parsed = JSON.parse(jsonDraft)
    } catch {
      return say('This is not valid JSON.')
    }
    const issues = validateProduct(parsed)
    if (issues.length > 0) {
      return say(`Please fix ${issues.length} ${issues.length === 1 ? 'problem' : 'problems'} before adding.`)
    }

    const obj = parsed as Record<string, unknown>
    const { id: givenId, ...rest } = obj
    const newId = typeof givenId === 'string' && givenId.trim() ? givenId.trim() : crypto.randomUUID()
    const row: Record<string, unknown> = {
      subtitle: null,
      description: null,
      mrp_inr: null,
      ...rest,
      name: String(obj.name).trim(),
      oem_ref: String(obj.oem_ref).trim(),
    }
    if (typeof row.subtitle === 'string') row.subtitle = row.subtitle.trim() || null
    if (typeof row.description === 'string') row.description = row.description.trim() || null

    const draft = jsonDraft
    const ok = schedule(
      'create',
      newId,
      String(row.name),
      SAVE_DELAY_S,
      () => insertProduct(newId, row),
      () => {
        if (editorOpen.current) return
        setJsonDraft(draft)
      }
    )
    if (ok) closeForm()
  }

  function remove(product: Product) {
    schedule('delete', product.id, product.name, DELETE_DELAY_S, async () => {
      const { data, error } = await supabase.from('products').delete().eq('id', product.id).select('id')

      if (error) return say(error.message)
      if (!data?.length) return say('Nothing was deleted. Check your admin access.')

      setProducts((list) => list.filter((p) => p.id !== product.id))
      say('Deleted', 'ok')
    })
  }

  /* ---------- Edit pages ---------- */

  if (form) {
    return (
      <>
        <ProductEditor
          form={form}
          editingId={editingId}
          notice={notice}
          resolveImage={resolveImage}
          adminHref={adminHref}
          homeHref={homeHref}
          onChange={(patch) => setForm((prev) => (prev ? { ...prev, ...patch } : prev))}
          onSubmit={save}
          onCancel={closeForm}
        />
        <PendingTray pending={pending} now={now} onCancel={cancel} />
      </>
    )
  }

  if (jsonDraft !== null) {
    return (
      <>
        <JsonImporter
          text={jsonDraft}
          notice={notice}
          adminHref={adminHref}
          homeHref={homeHref}
          onChange={setJsonDraft}
          onSubmit={submitJson}
          onCancel={closeForm}
        />
        <PendingTray pending={pending} now={now} onCancel={cancel} />
      </>
    )
  }

  /* ---------- List page ---------- */

  const modelName = MODEL_OPTIONS.find((m) => m.slug === f.model)?.name
  const trimmedQuery = f.q.trim()
  const activeFilterCount =
    (f.model !== 'all' ? 1 : 0) + (f.system !== 'all' ? 1 : 0) + (f.disc > 0 ? 1 : 0) + (priceActive ? 1 : 0)
  const hasResettable = activeFilterCount > 0 || trimmedQuery !== ''
  const pendingById = new Map(pending.map((p) => [p.productId, p]))
  const rangeStart = (page - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(page * PAGE_SIZE, sortedMetas.length)

  const chips: { key: string; label: string; onRemove: () => void }[] = []
  if (modelName) chips.push({ key: 'model', label: modelName, onRemove: () => update({ model: 'all' }) })
  if (f.system !== 'all') {
    const label = ALL_SYSTEM_DEFS.find((s) => s.id === f.system)?.label ?? f.system
    chips.push({ key: 'sys', label, onRemove: () => update({ system: 'all' }) })
  }
  if (f.disc > 0) chips.push({ key: 'disc', label: `${f.disc}% off or more`, onRemove: () => update({ disc: 0 }) })
  if (priceActive) chips.push({ key: 'price', label: `Up to ${inr(f.max as number)}`, onRemove: () => update({ max: null }) })
  if (trimmedQuery) chips.push({ key: 'q', label: `“${trimmedQuery}”`, onRemove: () => update({ q: '' }) })

  const rowClass =
    'flex min-h-10 cursor-pointer select-none items-center justify-between gap-3 py-1 text-[13.5px] text-ink/75 transition-colors hover:text-ink'
  const chipClass = (active: boolean) =>
    `min-h-10 cursor-pointer rounded-control border px-2 py-1.5 text-center text-[13px] transition-colors ${
      active
        ? 'border-heritage bg-heritage text-white'
        : 'border-line bg-canvas text-ink/75 hover:border-ink hover:text-ink'
    }`

  const abilities = [
    {
      title: 'Add in two ways',
      text: 'Use simple boxes (“as table”), or paste ready-made product data (“as JSON”). Both are checked before saving.',
    },
    {
      title: 'Edit details',
      text: `Change names, OEM refs, prices, images and reviews. Changes apply ${SAVE_DELAY_S} seconds after you save.`,
    },
    { title: 'Delete with undo', text: `Deleting waits ${DELETE_DELAY_S} seconds, so you can cancel a mistake.` },
    { title: 'Find parts fast', text: 'Search and filter by motorcycle, part type, price and discount, like the parts page.' },
  ]

  return (
    <section className="mx-auto max-w-[1600px] space-y-6 px-6 py-6">
      {/* Header */}
      <header className="space-y-5 border-b border-line pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className={`${DISPLAY_FONT} text-[36px] font-medium leading-[1.1] tracking-[-0.02em] text-ink`}>
              {ADMIN_TITLE}
            </h1>
            <p className="mt-3 max-w-[70ch] text-[15px] leading-[1.7] text-ink/70">
              Manage the Royal Enfield parts catalogue that customers see on royalspares.in. Add new products, update
              details and prices, and remove parts that are no longer sold.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link href={homeHref} className="btn-secondary inline-flex h-11 items-center gap-2 px-4 text-[13.5px]">
              <Home className="size-4" strokeWidth={1.5} />
              Home
            </Link>
            <AddProductMenu onTable={() => open(toEditor(), null)} onJson={openJson} />
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
          {abilities.map((a) => (
            <div key={a.title} className="border-l-2 border-heritage pl-3">
              <dt className="text-[13.5px] font-medium text-ink">{a.title}</dt>
              <dd className="mt-0.5 text-[13px] leading-5 text-ink/70">{a.text}</dd>
            </div>
          ))}
        </dl>
      </header>

      {/* Part type tabs */}
      <div className="overflow-x-auto">
        <div role="group" aria-label="Part type" className="flex w-full min-w-max gap-1 border-b border-line">
          {systemTabs.map((tab) => {
            const isActive = f.system === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => update({ system: tab.id })}
                aria-pressed={isActive}
                className={`-mb-px flex min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13.5px] transition-colors ${
                  isActive ? 'border-heritage font-medium text-ink' : 'border-transparent text-ink/70 hover:text-ink'
                } ${tab.count === 0 && !isActive ? 'opacity-60' : ''}`}
              >
                <span>{tab.label}</span>
                <span className="text-[12.5px] text-ink/60">{tab.count}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Search and controls */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-mute" strokeWidth={1.5} />
          <input
            type="search"
            value={f.q}
            onChange={(e) => update({ q: e.target.value })}
            placeholder="Search by name, OEM code or specification"
            aria-label="Search products"
            className="field h-11 w-full rounded-control pl-10 pr-10 text-[13.5px]"
          />
          {f.q && (
            <button
              onClick={() => update({ q: '' })}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center text-mute hover:text-ink"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              className="flex h-11 cursor-pointer items-center gap-1.5 rounded-control border border-line bg-canvas px-3.5 text-[13.5px] text-ink transition-colors hover:border-ink lg:hidden"
            >
              <SlidersHorizontal className="size-3.5 text-heritage" strokeWidth={1.5} />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="grid size-4 place-items-center rounded-full bg-heritage text-[10px] text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <p className="text-[13.5px] text-ink/70" aria-live="polite">
              <span className={`${DISPLAY_FONT} text-[17px] font-semibold text-ink`}>{sortedMetas.length}</span>{' '}
              {sortedMetas.length === 1 ? 'product' : 'products'}
              {modelName ? ` for ${modelName}` : ''}
              {sortedMetas.length !== metas.length && <span className="text-ink/60"> of {metas.length}</span>}
            </p>

            {hasResettable && (
              <button
                onClick={resetFilters}
                className="min-h-10 cursor-pointer text-[13px] text-ink/70 underline decoration-heritage decoration-1 underline-offset-4 transition-colors hover:text-ink"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="relative">
            <select
              value={f.sort}
              onChange={(e) => update({ sort: e.target.value as SortOption })}
              aria-label="Sort products"
              className="field h-11 cursor-pointer appearance-none truncate rounded-control bg-canvas pl-3 pr-8 text-[13.5px]"
            >
              <option value="newest">{tokens.length > 0 ? 'Best match' : 'Newest first'}</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="discount">Biggest discount</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-mute"
              strokeWidth={1.5}
            />
          </div>
        </div>

        {chips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
            {chips.map((c) => (
              <button
                key={c.key}
                onClick={c.onRemove}
                aria-label={`Remove filter: ${c.label}`}
                className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-canvas px-3 text-[12.5px] text-ink transition-colors hover:border-ink"
              >
                <span className="max-w-[16rem] truncate">{c.label}</span>
                <X className="size-3.5 text-ink/60" strokeWidth={1.75} />
              </button>
            ))}
          </div>
        )}
      </div>

      <NoticeLine notice={notice} />

      {/* Sidebar + products */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-6">
        <aside
          className={`${showFilters ? 'block' : 'hidden'} rounded-card border border-line bg-canvas p-4 lg:sticky lg:top-4 lg:block lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto`}
          aria-label="Filters"
        >
          <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
            <span className={`${DISPLAY_FONT} text-[18px] font-medium tracking-[-0.01em] text-ink`}>Filters</span>
            <button
              onClick={resetFilters}
              className="flex min-h-9 cursor-pointer items-center gap-1 text-[12.5px] text-ink/70 transition-colors hover:text-ink"
            >
              <RotateCcw className="size-3" strokeWidth={1.5} /> Reset
            </button>
          </div>

          <div className="space-y-5">
            {/* Motorcycle */}
            <fieldset className="space-y-1">
              <legend className="mb-1 text-[13px] font-medium text-ink">Motorcycle</legend>
              {modelCounts.map((opt) => (
                <label
                  key={opt.slug}
                  className={`${rowClass} ${opt.count === 0 && f.model !== opt.slug ? 'opacity-55' : ''}`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <input
                      type="radio"
                      name="filter-model"
                      checked={f.model === opt.slug}
                      onChange={() => update({ model: opt.slug })}
                      className="size-4 cursor-pointer accent-heritage"
                    />
                    <span className="truncate">{opt.name}</span>
                  </span>
                  <span className="text-[12.5px] text-ink/60">{opt.count}</span>
                </label>
              ))}
              {f.model !== 'all' && unknownFitCount > 0 && (
                <p className="pt-1 text-[12px] leading-5 text-ink/60">
                  {unknownFitCount} products have no listed motorcycle and are hidden for {modelName}.
                </p>
              )}
            </fieldset>

            {/* Price */}
            {priceCeil > priceFloor && (
              <div className="space-y-2 border-t border-line pt-4">
                <div className="flex items-center justify-between">
                  <label htmlFor="filter-price" className="text-[13px] font-medium text-ink">
                    Price
                  </label>
                  <span className="font-price text-[13px] font-semibold text-ink">
                    {inr(priceFloor)} – {inr(priceValue)}
                    {!priceActive ? '+' : ''}
                  </span>
                </div>
                <input
                  id="filter-price"
                  type="range"
                  min={priceFloor}
                  max={priceCeil}
                  step={PRICE_STEP}
                  value={priceValue}
                  onChange={(e) => {
                    const v = Number(e.target.value)
                    update({ max: v >= priceCeil ? null : v })
                  }}
                  className="h-6 w-full cursor-pointer accent-heritage"
                />
                <div className="flex justify-between font-price text-[12px] font-semibold text-ink/60">
                  <span>{inr(priceFloor)}</span>
                  <span>{inr(priceCeil)}+</span>
                </div>
              </div>
            )}

            {/* Part type */}
            <fieldset className="space-y-1 border-t border-line pt-4">
              <legend className="mb-1 text-[13px] font-medium text-ink">Part type</legend>
              {systemTabs.map((s) => (
                <label key={s.id} className={`${rowClass} ${s.count === 0 && f.system !== s.id ? 'opacity-55' : ''}`}>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <input
                      type="radio"
                      name="filter-system"
                      checked={f.system === s.id}
                      onChange={() => update({ system: s.id })}
                      className="size-4 cursor-pointer accent-heritage"
                    />
                    <span className="truncate">{s.label}</span>
                  </span>
                  <span className="text-[12.5px] text-ink/60">{s.count}</span>
                </label>
              ))}
            </fieldset>

            {/* Discount */}
            <div className="space-y-2.5 border-t border-line pt-4">
              <h4 className="text-[13px] font-medium text-ink">Discount</h4>
              <div className="grid grid-cols-2 gap-2">
                {DISCOUNT_STEPS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={f.disc === d}
                    onClick={() => update({ disc: f.disc === d ? 0 : d })}
                    className={chipClass(f.disc === d)}
                  >
                    {d}% or more
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        <div ref={gridRef} className="scroll-mt-4 space-y-6">
          {loading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }, (_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : sortedMetas.length === 0 ? (
            <div className="rounded-panel border border-line bg-canvas p-8 py-16 text-center">
              <p className={`${DISPLAY_FONT} text-[20px] font-medium text-ink`}>
                {metas.length === 0 ? 'No products yet' : 'No matching products found'}
              </p>
              <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] leading-6 text-ink/70">
                {metas.length === 0
                  ? 'Add your first product to get started.'
                  : trimmedQuery
                    ? `Nothing matches “${trimmedQuery}”. Try fewer words or clear the filters.`
                    : 'Clear the filters to see every product.'}
              </p>
              {metas.length > 0 && (
                <button onClick={resetFilters} className="btn-secondary mt-5 h-11 cursor-pointer px-4 text-[13.5px]">
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {pagedMetas.map((m) => {
                  const p = pendingById.get(m.row.id)
                  return (
                    <AdminProductCard
                      key={m.row.id}
                      meta={m}
                      imageSrc={resolveImage(findImage(m.row.images))}
                      pending={p}
                      now={now}
                      onEdit={() => edit(m.row.id)}
                      onCopy={() => edit(m.row.id, true)}
                      onDelete={() => remove(m.row)}
                      onCancel={() => p && cancel(p.key)}
                    />
                  )
                })}
              </div>

              <nav
                aria-label="Pagination"
                className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-[12.5px] text-ink/70"
              >
                <span>
                  {rangeStart}–{rangeEnd} of {sortedMetas.length} products
                </span>

                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => goToPage(page - 1)}
                      disabled={page === 1}
                      aria-label="Previous page"
                      className="grid size-10 cursor-pointer place-items-center rounded-control border border-line bg-canvas text-ink/70 transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="size-4" strokeWidth={1.5} />
                    </button>
                    <PageButtons items={getPageItems(page, totalPages, 1)} page={page} onPage={goToPage} />
                    <button
                      onClick={() => goToPage(page + 1)}
                      disabled={page === totalPages}
                      aria-label="Next page"
                      className="grid size-10 cursor-pointer place-items-center rounded-control border border-line bg-canvas text-ink/70 transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronRight className="size-4" strokeWidth={1.5} />
                    </button>
                  </div>
                )}
              </nav>
            </>
          )}
        </div>
      </div>

      <PendingTray pending={pending} now={now} onCancel={cancel} />
    </section>
  )
}