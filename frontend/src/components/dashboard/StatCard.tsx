import { cn } from '@/lib/utils'
import { LucideIcon } from 'lucide-react'

interface StatCardProps {
  label: string
  value: string | number
  icon: LucideIcon
  color?: 'cyan' | 'red' | 'green' | 'orange' | 'yellow'
  trend?: string
  subtitle?: string
  pulse?: boolean
}

const colorMap = {
  cyan: {
    icon: 'text-accent-cyan',
    bg: 'bg-accent-cyan/10 border-accent-cyan/20',
    value: 'text-accent-cyan',
  },
  red: {
    icon: 'text-accent-red',
    bg: 'bg-accent-red/10 border-accent-red/20',
    value: 'text-accent-red',
  },
  green: {
    icon: 'text-accent-green',
    bg: 'bg-accent-green/10 border-accent-green/20',
    value: 'text-accent-green',
  },
  orange: {
    icon: 'text-accent-orange',
    bg: 'bg-accent-orange/10 border-accent-orange/20',
    value: 'text-accent-orange',
  },
  yellow: {
    icon: 'text-accent-yellow',
    bg: 'bg-accent-yellow/10 border-accent-yellow/20',
    value: 'text-accent-yellow',
  },
}

export default function StatCard({ label, value, icon: Icon, color = 'cyan', trend, subtitle, pulse }: StatCardProps) {
  const c = colorMap[color]
  return (
    <div className="siem-card p-5 relative overflow-hidden group hover:border-opacity-50 transition-all">
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-text-muted uppercase tracking-wider mb-2">{label}</p>
          <p className={cn('text-3xl font-display font-bold', c.value)}>{value}</p>
          {subtitle && <p className="text-xs text-text-muted mt-1">{subtitle}</p>}
          {trend && <p className="text-xs text-text-secondary mt-2">{trend}</p>}
        </div>
        <div className={cn('p-2.5 rounded-lg border relative', c.bg)}>
          <Icon className={cn('w-5 h-5', c.icon)} />
          {pulse && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-accent-red animate-ping" />
          )}
        </div>
      </div>
      <div className={cn('absolute bottom-0 left-0 h-px w-0 group-hover:w-full transition-all duration-500', `bg-gradient-to-r from-transparent via-${color === 'cyan' ? 'accent-cyan' : 'accent-red'}/50 to-transparent`)} />
    </div>
  )
}
