'use client'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { TimelineBucket } from '@/types'
import { format } from 'date-fns'

interface TimelineChartProps {
  data: TimelineBucket[]
  height?: number
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-bg-secondary border border-border-primary rounded-lg p-3 shadow-lg text-xs">
      <p className="text-text-muted mb-2 font-mono">{label}</p>
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-text-secondary">{p.name}:</span>
          <span className="font-bold" style={{ color: p.color }}>{p.value}</span>
        </div>
      ))}
    </div>
  )
}

export default function TimelineChart({ data, height = 200 }: TimelineChartProps) {
  const formatted = (data ?? []).map(d => ({
    ...d,
    time: (() => {
      try { return format(new Date(d.time), 'HH:mm') } catch { return d.time ?? '' }
    })(),
    critical: d.by_severity?.critical ?? 0,
    high: d.by_severity?.high ?? 0,
    medium: d.by_severity?.medium ?? 0,
    low: d.by_severity?.low ?? 0,
    info: d.by_severity?.info ?? 0,
  }))

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={formatted} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
        <defs>
          {[
            { id: 'critical', color: '#ff3b5c' },
            { id: 'high', color: '#ff8c42' },
            { id: 'medium', color: '#ffd60a' },
            { id: 'low', color: '#00ff9d' },
          ].map(({ id, color }) => (
            <linearGradient key={id} id={`grad-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.3} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e2d3d" />
        <XAxis dataKey="time" tick={{ fill: '#4a5568', fontSize: 10, fontFamily: 'JetBrains Mono' }} tickLine={false} axisLine={{ stroke: '#1e2d3d' }} />
        <YAxis tick={{ fill: '#4a5568', fontSize: 10 }} tickLine={false} axisLine={false} />
        <Tooltip content={<CustomTooltip />} />
        {[
          { key: 'critical', color: '#ff3b5c' },
          { key: 'high', color: '#ff8c42' },
          { key: 'medium', color: '#ffd60a' },
        ].map(({ key, color }) => (
          <Area
            key={key}
            type="monotone"
            dataKey={key}
            stroke={color}
            strokeWidth={1.5}
            fill={`url(#grad-${key})`}
            stackId="1"
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}
