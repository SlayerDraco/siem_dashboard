'use client'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import { EVENT_TYPE_COLORS, EVENT_TYPE_LABELS } from '@/lib/utils'

interface EventTypeChartProps {
  data: Record<string, number>
  height?: number
}

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null
  const { name, value } = payload[0]
  return (
    <div className="bg-bg-secondary border border-border-primary rounded-lg p-3 text-xs shadow-lg">
      <p className="font-medium text-text-primary">{EVENT_TYPE_LABELS[name] || name}</p>
      <p className="text-text-muted">{value} events</p>
    </div>
  )
}

export default function EventTypeChart({ data, height = 200 }: EventTypeChartProps) {
  const chartData = Object.entries(data ?? {})
    .map(([key, value]) => ({ name: key, value: value ?? 0 }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)

  if (!chartData.length) {
    return <div className="flex items-center justify-center h-32 text-text-muted text-sm">No data</div>
  }

  const total = chartData.reduce((s, d) => s + d.value, 0)

  return (
    <div className="flex items-center gap-4">
      <ResponsiveContainer width={height} height={height}>
        <PieChart>
          <Pie data={chartData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" strokeWidth={0}>
            {chartData.map((entry) => (
              <Cell key={entry.name} fill={EVENT_TYPE_COLORS[entry.name] || '#4a5568'} opacity={0.85} />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="flex-1 space-y-1.5 min-w-0">
        {chartData.map(({ name, value }) => (
          <div key={name} className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: EVENT_TYPE_COLORS[name] || '#4a5568' }} />
            <span className="text-xs text-text-secondary truncate flex-1">{EVENT_TYPE_LABELS[name] || name}</span>
            <span className="text-xs font-mono text-text-primary shrink-0">{value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
