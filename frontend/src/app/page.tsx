'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function Home() {
  const router = useRouter()
  useEffect(() => {
    const token = localStorage.getItem('siem_token')
    router.replace(token ? '/dashboard' : '/login')
  }, [router])
  return (
    <div className="flex items-center justify-center h-screen bg-bg-primary">
      <div className="text-accent-cyan font-mono text-sm animate-pulse">Initializing SIEM...</div>
    </div>
  )
}
