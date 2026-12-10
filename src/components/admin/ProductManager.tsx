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
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Home,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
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
const UPDATE_DELAY_S = 10

// Supabase Storage bucket used when an image is saved as a relative path (e.g. "parts/abc.webp").
// Full URLs (https://...) and paths starting with "/" are used as they are.
const IMAGE_BUCKET = 'products'

const SUMMARY_COLUMNS =
  'id, name, oem_ref, subtitle, price_inr, mrp_inr, images, category, fitment, compatibility'

const TEXT_FIELDS = ['id', 'oem_ref', 'name', 'subtitle', 'description'] as const
const NUMBER_FIELDS = ['price_inr', 'mrp_inr'] as const
const JSON_DEFAULTS: Record<string, unknown> = {
  category: {},
  fitment: {},
  pricing: {},
  policy: {},
  images: [],
  compatibility: [],
  installation_steps: [],
  box_contents: { items: [] },
  warranty: {},
  reviews: [],
}

type Product = Record<string, any>
type Form = Record<string, string>

type Pending = {
  key: string
  kind: 'delete' | 'update'
  productId: string
  name: string
  totalMs: number
  endsAt: number
  restore?: () => void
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

function toForm(product?: Product): Form {
  const form: Form = {}
  for (const f of [...TEXT_FIELDS, ...NUMBER_FIELDS]) {
    form[f] = String(product?.[f] ?? '')
  }
  for (const [f, empty] of Object.entries(JSON_DEFAULTS)) {
    form[f] = JSON.stringify(product?.[f] ?? empty, null, 2)
  }
  return form
}

function jsonProblem(text: string): string | null {
  try {
    return JSON.parse(text) === null ? 'Cannot be null' : null
  } catch {
    return 'Not valid JSON'
  }
}

const humanize = (key: string) => key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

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
/* Edit page                                                           */
/* ------------------------------------------------------------------ */

const titleInput =
  'w-full resize-none border-0 border-b-2 border-line bg-transparent px-0 pb-2 outline-none transition-colors placeholder:text-ink/30 focus:border-heritage disabled:text-ink/50'

function ProductEditor({
  form,
  editingId,
  message,
  saving,
  imageSrc,
  adminHref,
  homeHref,
  onChange,
  onSubmit,
  onCancel,
}: {
  form: Form
  editingId: string | null
  message: string
  saving: boolean
  imageSrc?: string
  adminHref: string
  homeHref: string
  onChange: (field: string, value: string) => void
  onSubmit: (e: React.FormEvent) => void
  onCancel: () => void
}) {
  const isEdit = editingId !== null
  const [imgFailed, setImgFailed] = useState(false)
  useEffect(() => setImgFailed(false), [imageSrc])

  const price = Number(form.price_inr)
  const mrp = Number(form.mrp_inr)
  const off =
    form.price_inr.trim() && form.mrp_inr.trim() && price > 0 && mrp > price
      ? Math.round(((mrp - price) / mrp) * 100)
      : 0

  const block = 'rounded-card border border-line bg-canvas p-4'
  const mono = 'field w-full rounded-control p-3 font-mono text-[12.5px] leading-5'

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-[1280px] space-y-6 p-6">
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

      {/* Title block: name, OEM ref and ID are the headline of this page */}
      <header className="space-y-5">
        <p className="text-[13.5px] text-ink/60">{isEdit ? 'Editing product' : 'New product'}</p>

        <label className="block">
          <span className="sr-only">Product name</span>
          <AutoTextarea
            className={`${titleInput} ${DISPLAY_FONT} text-[36px] font-medium leading-[1.15] tracking-[-0.02em] text-ink`}
            placeholder="Product name"
            required
            value={form.name}
            onChange={(e) => onChange('name', e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          />
        </label>

        <div className="grid gap-6 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[13px] font-medium text-ink/70">OEM ref</span>
            <input
              className={`${titleInput} text-[26px] font-semibold text-ink`}
              placeholder="OEM ref"
              required
              value={form.oem_ref}
              onChange={(e) => onChange('oem_ref', e.target.value)}
            />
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
              onChange={(e) => onChange('id', e.target.value)}
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-[13px] font-medium text-ink/70">Subtitle</span>
          <AutoTextarea
            className={`${titleInput} text-[18px] leading-7 text-ink/90`}
            placeholder="Short line under the name"
            value={form.subtitle}
            onChange={(e) => onChange('subtitle', e.target.value)}
          />
        </label>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Left: all the long content, fully visible */}
        <div className="space-y-4">
          <section className={block}>
            <h2 className="mb-2 text-[15px] font-medium text-ink">Description</h2>
            <AutoTextarea
              className="field min-h-[7rem] w-full rounded-control p-3 text-[14.5px] leading-6"
              value={form.description}
              onChange={(e) => onChange('description', e.target.value)}
            />
          </section>

          {Object.keys(JSON_DEFAULTS).map((f) => {
            const problem = jsonProblem(form[f])
            return (
              <section key={f} className={block}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h2 className="text-[15px] font-medium text-ink">{humanize(f)}</h2>
                  {problem ? (
                    <span className="text-[12.5px] text-red-600">{problem}</span>
                  ) : (
                    <span className="flex items-center gap-1 text-[12.5px] text-stock">
                      <Check className="size-3.5" strokeWidth={1.75} />
                      Valid
                    </span>
                  )}
                </div>
                <AutoTextarea
                  className={mono}
                  spellCheck={false}
                  value={form[f]}
                  onChange={(e) => onChange(f, e.target.value)}
                />
              </section>
            )
          })}
        </div>

        {/* Right: image, prices, save */}
        <aside className="space-y-4 lg:sticky lg:top-4">
          <div className={block}>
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
              {imageSrc && !imgFailed ? 'First image in the Images list.' : 'No image found in the Images list.'}
            </p>
          </div>

          <div className={`${block} space-y-3`}>
            <h2 className="text-[15px] font-medium text-ink">Price</h2>
            <label className="block">
              <span className="mb-1 block text-[13px] text-ink/70">Selling price (₹)</span>
              <input
                className="field h-12 w-full rounded-control px-3 font-price text-[20px] font-semibold"
                type="number"
                step="any"
                value={form.price_inr}
                onChange={(e) => onChange('price_inr', e.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[13px] text-ink/70">MRP (₹)</span>
              <input
                className="field h-12 w-full rounded-control px-3 font-price text-[20px] font-semibold"
                type="number"
                step="any"
                value={form.mrp_inr}
                onChange={(e) => onChange('mrp_inr', e.target.value)}
              />
            </label>
            {off > 0 && <p className="text-[13px] text-stock">Customers see {off}% off.</p>}
          </div>

          <div className={`${block} space-y-3`}>
            {message && (
              <p role="alert" className="text-[13.5px] text-red-600">
                {message}
              </p>
            )}
            <button className="btn-primary h-12 w-full cursor-pointer text-[14px]" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Save product'}
            </button>
            {isEdit && (
              <p className="text-[12.5px] leading-5 text-ink/60">
                Changes are applied {UPDATE_DELAY_S} seconds after you save. You can cancel before then.
              </p>
            )}
            <button type="button" onClick={onCancel} className="btn-secondary h-11 w-full cursor-pointer text-[13.5px]">
              Back to products
            </button>
          </div>
        </aside>
      </div>
    </form>
  )
}

/* ------------------------------------------------------------------ */
/* Countdown tray                                                      */
/* ------------------------------------------------------------------ */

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
                  {isDelete ? 'Deleting' : 'Saving changes to'} in {secondsLeft}s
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
  const [form, setForm] = useState<Form | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const gridRef = useRef<HTMLDivElement>(null)

  // delayed actions (delete after 20s, update after 10s)
  const [pending, setPending] = useState<Pending[]>([])
  const [now, setNow] = useState(() => Date.now())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const formOpen = useRef(false)
  formOpen.current = form !== null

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
          setMessage(error.message)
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
  }, [supabase])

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
  ) {
    const key = `${kind}:${productId}`
    if (timers.current.has(key)) return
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
  }

  function cancel(key: string) {
    const timer = timers.current.get(key)
    if (timer) clearTimeout(timer)
    timers.current.delete(key)
    const item = pending.find((p) => p.key === key)
    setPending((list) => list.filter((p) => p.key !== key))
    item?.restore?.()
    setMessage(item?.kind === 'delete' ? 'Delete cancelled' : 'Update cancelled')
  }

  /* ---------- Edit / save / delete ---------- */

  async function edit(id: string, copy = false) {
    const { data, error } = await supabase.from('products').select('*').eq('id', id).single()
    if (error) return setMessage(error.message)
    if (copy) open({ ...toForm(data), id: '', reviews: '[]' }, null)
    else open(toForm(data), id)
  }

  function open(next: Form, id: string | null) {
    setForm(next)
    setEditingId(id)
    setMessage('')
    window.scrollTo({ top: 0 })
  }

  function closeForm() {
    setForm(null)
    setEditingId(null)
    setMessage('')
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!form) return

    const row: Product = {
      oem_ref: form.oem_ref.trim(),
      name: form.name.trim(),
      subtitle: form.subtitle.trim() || null,
      description: form.description.trim() || null,
    }
    for (const field of NUMBER_FIELDS) {
      row[field] = form[field].trim() === '' ? null : Number(form[field])
    }
    for (const field of Object.keys(JSON_DEFAULTS)) {
      try {
        row[field] = JSON.parse(form[field])
      } catch {
        return setMessage(`"${humanize(field)}" is not valid JSON`)
      }
      if (row[field] === null) return setMessage(`"${humanize(field)}" cannot be null`)
    }

    // Editing: wait 10 seconds so the change can still be cancelled
    if (editingId !== null) {
      const id = editingId
      const snapshot = form
      schedule(
        'update',
        id,
        row.name,
        UPDATE_DELAY_S,
        async () => {
          const { data, error } = await supabase
            .from('products')
            .update({ ...row, updated_at: new Date().toISOString() })
            .eq('id', id)
            .select('id')
          if (error) return setMessage(error.message)
          if (!data?.length) return setMessage('Nothing was saved. Check your admin access.')
          setMessage('Saved')
          refreshOne(id)
        },
        // cancelling brings the form back with the edits intact
        () => {
          if (formOpen.current) return
          setForm(snapshot)
          setEditingId(id)
        }
      )
      closeForm()
      return
    }

    // New product or copy: saved straight away
    const newId = form.id.trim() || crypto.randomUUID()
    setSaving(true)
    const { data, error } = await supabase
      .from('products')
      .insert({ ...row, id: newId, updated_at: new Date().toISOString() })
      .select('id')
    setSaving(false)

    if (error) return setMessage(error.message)
    if (!data?.length) return setMessage('Nothing was saved. Check your admin access.')

    closeForm()
    setMessage('Saved')
    refreshOne(newId)
  }

  function remove(product: Product) {
    schedule('delete', product.id, product.name, DELETE_DELAY_S, async () => {
      const { data, error } = await supabase.from('products').delete().eq('id', product.id).select('id')

      if (error) return setMessage(error.message)
      if (!data?.length) return setMessage('Nothing was deleted. Check your admin access.')

      setProducts((list) => list.filter((p) => p.id !== product.id))
      setMessage('Deleted')
    })
  }

  /* ---------- Edit page ---------- */

  const formImages = form?.images
  const editorImage = useMemo(() => {
    if (!formImages) return undefined
    try {
      return resolveImage(findImage(JSON.parse(formImages)))
    } catch {
      return undefined
    }
  }, [formImages, resolveImage])

  if (form) {
    return (
      <>
        <ProductEditor
          form={form}
          editingId={editingId}
          message={message}
          saving={saving}
          imageSrc={editorImage}
          adminHref={adminHref}
          homeHref={homeHref}
          onChange={(field, value) => setForm((prev) => (prev ? { ...prev, [field]: value } : prev))}
          onSubmit={save}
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
    { title: 'Add and copy', text: 'Create a new part, or copy an existing one as a starting point.' },
    { title: 'Edit details', text: `Change names, OEM refs, prices, images and fitment. Changes apply ${UPDATE_DELAY_S} seconds after you save.` },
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
            <button
              className="btn-primary flex h-11 cursor-pointer items-center gap-1.5 px-4 text-[13.5px]"
              onClick={() => open(toForm(), null)}
            >
              <Plus className="size-4" />
              Add product
            </button>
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

      {message && (
        <p role="status" className="text-[13.5px] text-ink/80">
          {message}
        </p>
      )}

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