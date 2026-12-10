'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const PAGE_SIZE = 25

type Profile = Record<string, unknown>

function show(value: unknown) {
  if (value === null || value === '') return '-'
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

export default function ProfileManager() {
  const [supabase] = useState(() => createClient())
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      const { data, count, error } = await supabase
        .from('profiles')
        .select('*', { count: 'exact' })
        .order('id')
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
      if (cancelled) return

      setMessage(error?.message ?? '')
      setProfiles(data ?? [])
      setTotal(count ?? 0)
      setLoading(false)
    }
    load()

    return () => {
      cancelled = true
    }
  }, [supabase, page])

  const columns = Object.keys(profiles[0] ?? {})
  const button = 'rounded border border-gray-400 px-3 py-1 disabled:opacity-50'

  return (
    <section className="mx-auto max-w-6xl space-y-3 p-4">
      <h2 className="text-xl font-bold">Profiles ({total})</h2>

      {message && <p role="alert" className="text-red-600">{message}</p>}
      {loading && <p>Loading...</p>}
      {!loading && !message && profiles.length === 0 && <p>No profiles found.</p>}

      {profiles.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c} className="border-b p-2">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {profiles.map((p) => (
                <tr key={String(p.id)}>
                  {columns.map((c) => (
                    <td key={c} className="border-b p-2">{show(p[c])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <button className={button} disabled={page === 0 || loading} onClick={() => setPage(page - 1)}>Previous</button>
        <p className="text-sm">Page {page + 1} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}</p>
        <button className={button} disabled={(page + 1) * PAGE_SIZE >= total || loading} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </section>
  )
}