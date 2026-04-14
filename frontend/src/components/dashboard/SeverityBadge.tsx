import { cn } from '@/lib/utils'
import { Severity } from '@/types'

interface SeverityBadgeProps {
  severity?: Severity | string
  size?: 'sm' | 'md'
}

const styles: Record<string, string> = {
  critical: 'badge-critical',
  high: 'badge-high',
  medium: 'badge-medium',
  low: 'badge-low',
  info: 'badge-info',
}

export default function SeverityBadge({ severity, size = 'sm' }: SeverityBadgeProps) {
  const normalized = (severity ?? 'info').toLowerCase()
  const styleClass = styles[normalized] ?? 'badge-info'
  return (
    <span className={cn(
      'inline-flex items-center rounded-md font-mono font-semibold uppercase tracking-wider',
      styleClass,
      size === 'sm' ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2.5 py-1'
    )}>
      {normalized}
    </span>
  )
}
