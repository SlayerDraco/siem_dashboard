'use client'
import Sidebar from '@/components/dashboard/Sidebar'
import LiveEventFeed from '@/components/feed/LiveEventFeed'
import { Radio } from 'lucide-react'
import { useAuthStore } from '@/store/auth'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

export default function EventsPage() {
  const { isAuthenticated, loadFromStorage } = useAuthStore()
  const router = useRouter()
  useEffect(() => { loadFromStorage() }, [loadFromStorage])
  useEffect(() => { if (!isAuthenticated) router.replace('/login') }, [isAuthenticated, router])

  return (
    <div className="flex h-screen overflow-hidden bg-bg-primary">
      <Sidebar />
      <main className="flex-1 overflow-hidden ml-16 lg:ml-56 flex flex-col">
        <div className="px-6 py-4 border-b border-border-primary flex items-center gap-2 shrink-0">
          <Radio className="w-5 h-5 text-accent-cyan" />
          <h1 className="font-display text-xl font-bold">Live Event Stream</h1>
        </div>
        <div className="flex-1 overflow-hidden p-4">
          <LiveEventFeed />
        </div>
      </main>
    </div>
  )
}
