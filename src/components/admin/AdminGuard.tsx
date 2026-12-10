'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [allowed, setAllowed] = useState(false)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    const supabase = createClient()
    let active = true

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED') return

      // run outside the callback: calling Supabase inside it can freeze the client
      setTimeout(async () => {
        if (!active) return
        if (!session) {
          setAllowed(false)
          return router.replace('/login')
        }

        const { data: isAdmin, error } = await supabase.rpc('is_admin')
        if (!active) return
        if (error) return setProblem(error.message)
        if (!isAdmin) {
          setAllowed(false)
          return router.replace('/')
        }

        setProblem('')
        setAllowed(true)
      }, 0)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [router])

  if (allowed) return <>{children}</>
  return <p>{problem || 'Checking access...'}</p>
}