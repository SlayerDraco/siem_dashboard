'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Shield, LayoutDashboard, Bell, Search, GitBranch,
  Terminal, Settings, LogOut, ChevronRight, Radio,
  Activity, Map
} from 'lucide-react'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/alerts', label: 'Alerts', icon: Bell, badge: 'alerts' },
  { href: '/events', label: 'Live Events', icon: Radio },
  { href: '/search', label: 'Search', icon: Search },
  { href: '/investigation', label: 'Investigation', icon: GitBranch },
  { href: '/simulation', label: 'Simulation', icon: Terminal },
]

interface SidebarProps {
  alertCount?: number
}

export default function Sidebar({ alertCount = 0 }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuthStore()

  function handleLogout() {
    logout()
    router.replace('/login')
  }

  return (
    <aside className="fixed left-0 top-0 bottom-0 w-16 lg:w-56 bg-bg-secondary border-r border-border-primary flex flex-col z-50 transition-all">
      {/* Logo */}
      <div className="flex items-center gap-3 p-4 border-b border-border-primary h-16 shrink-0">
        <div className="p-1.5 rounded-lg bg-accent-cyan/10 border border-accent-cyan/20 shrink-0">
          <Shield className="w-5 h-5 text-accent-cyan" />
        </div>
        <span className="hidden lg:block font-display font-bold text-text-primary text-sm truncate">SIEM Platform</span>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ href, label, icon: Icon, badge }) => {
          const active = pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all group relative',
                active
                  ? 'bg-accent-cyan/10 text-accent-cyan border border-accent-cyan/20'
                  : 'text-text-secondary hover:text-text-primary hover:bg-bg-hover'
              )}
            >
              <Icon className={cn('w-4 h-4 shrink-0', active ? 'text-accent-cyan' : 'text-text-muted group-hover:text-text-secondary')} />
              <span className="hidden lg:block">{label}</span>
              {badge === 'alerts' && alertCount > 0 && (
                <span className="hidden lg:flex ml-auto items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-accent-red/20 text-accent-red text-xs font-bold border border-accent-red/30">
                  {alertCount > 99 ? '99+' : alertCount}
                </span>
              )}
              {active && (
                <ChevronRight className="hidden lg:block w-3 h-3 ml-auto text-accent-cyan/60" />
              )}
            </Link>
          )
        })}
      </nav>

      {/* User info */}
      <div className="p-3 border-t border-border-primary space-y-1">
        <div className="hidden lg:flex items-center gap-2 px-3 py-2 rounded-lg bg-bg-card">
          <div className="w-7 h-7 rounded-full bg-accent-cyan/20 border border-accent-cyan/30 flex items-center justify-center shrink-0">
            <span className="text-xs font-bold text-accent-cyan">
              {user?.username?.[0]?.toUpperCase() || 'U'}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-text-primary truncate">{user?.username}</div>
            <div className="text-xs text-text-muted capitalize">{user?.role}</div>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm text-text-muted hover:text-accent-red hover:bg-accent-red/5 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span className="hidden lg:block">Logout</span>
        </button>
      </div>
    </aside>
  )
}
