'use client'
import { GeoCountry } from '@/types'

interface GeoMapProps {
  countries: GeoCountry[]
}

// Simplified world map as SVG paths - top attacking countries
const WORLD_DOTS: Array<{ country: string; x: number; y: number }> = [
  { country: 'US', x: 18, y: 38 },
  { country: 'CN', x: 73, y: 35 },
  { country: 'RU', x: 60, y: 25 },
  { country: 'DE', x: 50, y: 28 },
  { country: 'GB', x: 47, y: 26 },
  { country: 'FR', x: 48, y: 30 },
  { country: 'BR', x: 27, y: 57 },
  { country: 'IN', x: 68, y: 42 },
  { country: 'NL', x: 49, y: 27 },
  { country: 'UA', x: 55, y: 28 },
  { country: 'KR', x: 77, y: 34 },
  { country: 'JP', x: 79, y: 33 },
  { country: 'CA', x: 15, y: 28 },
  { country: 'AU', x: 77, y: 65 },
  { country: 'IR', x: 62, y: 36 },
]

export default function GeoMap({ countries }: GeoMapProps) {
  const countryMap = new Map(countries.map(c => [c.country_code, c]))
  const maxCount = Math.max(...countries.map(c => c.count), 1)

  return (
    <div className="relative w-full bg-bg-secondary rounded-lg border border-border-primary overflow-hidden" style={{ paddingTop: '50%' }}>
      <div className="absolute inset-0 p-4">
        {/* Background grid */}
        <svg className="absolute inset-0 w-full h-full opacity-10" viewBox="0 0 100 50" preserveAspectRatio="none">
          {Array.from({ length: 10 }, (_, i) => (
            <line key={`h${i}`} x1="0" y1={i * 5} x2="100" y2={i * 5} stroke="#00d4ff" strokeWidth="0.1" />
          ))}
          {Array.from({ length: 20 }, (_, i) => (
            <line key={`v${i}`} x1={i * 5} y1="0" x2={i * 5} y2="50" stroke="#00d4ff" strokeWidth="0.1" />
          ))}
        </svg>

        {/* World map dots */}
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 50" preserveAspectRatio="xMidYMid meet">
          {WORLD_DOTS.map(({ country, x, y }) => {
            const data = countryMap.get(country)
            const scale = data ? Math.log(data.count + 1) / Math.log(maxCount + 1) : 0
            const isActive = !!data
            const radius = isActive ? 0.5 + scale * 2 : 0.3

            return (
              <g key={country}>
                {isActive && (
                  <>
                    <circle cx={x} cy={y} r={radius * 2.5} fill="#ff3b5c" opacity={0.1}>
                      <animate attributeName="r" values={`${radius * 2.5};${radius * 4};${radius * 2.5}`} dur="2s" repeatCount="indefinite" />
                    </circle>
                    <circle cx={x} cy={y} r={radius * 1.5} fill="#ff3b5c" opacity={0.2} />
                  </>
                )}
                <circle
                  cx={x} cy={y} r={radius}
                  fill={isActive ? '#ff3b5c' : '#1e2d3d'}
                  stroke={isActive ? '#ff3b5c' : 'none'}
                  strokeWidth={isActive ? 0.1 : 0}
                  opacity={isActive ? 0.9 : 0.5}
                />
              </g>
            )
          })}
        </svg>

        {/* Legend */}
        <div className="absolute bottom-2 right-2 flex items-center gap-2 text-xs">
          <span className="flex items-center gap-1 text-text-muted">
            <span className="w-2 h-2 rounded-full bg-accent-red animate-ping" />
            Attack origins
          </span>
        </div>
      </div>

      {/* Country list overlay */}
      {countries.length > 0 && (
        <div className="absolute top-2 left-2 space-y-1 max-h-[80%] overflow-auto">
          {countries.slice(0, 6).map(c => (
            <div key={c.country_code} className="flex items-center gap-1.5 bg-bg-primary/80 rounded px-2 py-1 backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-red" />
              <span className="text-xs font-mono text-text-secondary">{c.country_code}</span>
              <span className="text-xs text-accent-red font-bold">{c.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
