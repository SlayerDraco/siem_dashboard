'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Shield, Terminal, Eye, EyeOff, AlertCircle } from 'lucide-react'
import { login } from '@/lib/api'
import { useAuthStore } from '@/store/auth'

export default function LoginPage() {
  const router = useRouter()
  const { setAuth, isAuthenticated } = useAuthStore()
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('admin123')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [bootLines, setBootLines] = useState<string[]>([])

  useEffect(() => {
    if (isAuthenticated) { router.replace('/dashboard'); return }
    const lines = [
      '> Initializing SIEM Platform v1.0.0...',
      '> Loading threat intelligence feeds...',
      '> Connecting to Elasticsearch cluster...',
      '> Starting event correlation engine...',
      '> MITRE ATT&CK framework loaded...',
      '> System ready. Authentication required.',
    ]
    let i = 0
    const interval = setInterval(() => {
      if (i < lines.length) { setBootLines(prev => [...prev, lines[i]]); i++ }
      else clearInterval(interval)
    }, 280)
    return () => clearInterval(interval)
  }, [isAuthenticated, router])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(''); setLoading(true)
    try {
      const res = await login(username, password)
      setAuth(res.data.user, res.data.access_token)
      router.replace('/dashboard')
    } catch {
      setError('Invalid credentials. Try admin/admin123 or analyst/analyst123')
    } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen bg-bg-primary flex">
      {/* Left side - terminal boot */}
      <div className="hidden lg:flex flex-col justify-center w-1/2 p-16 border-r border-border-primary relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-cyan-950/20 to-transparent pointer-events-none" />
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent-cyan/30 to-transparent" />

        <div className="flex items-center gap-3 mb-12">
          <div className="p-3 rounded-lg bg-accent-cyan/10 border border-accent-cyan/20">
            <Shield className="w-8 h-8 text-accent-cyan" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-text-primary">SIEM Platform</h1>
            <p className="text-text-secondary text-sm">Security Operations Center</p>
          </div>
        </div>

        {/* Terminal */}
        <div className="bg-bg-secondary border border-border-primary rounded-lg p-6 scanline">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-3 h-3 rounded-full bg-red-500/70" />
            <div className="w-3 h-3 rounded-full bg-yellow-500/70" />
            <div className="w-3 h-3 rounded-full bg-green-500/70" />
            <span className="ml-2 text-xs text-text-muted font-mono">siem-boot.sh</span>
          </div>
          <div className="font-mono text-sm space-y-1 min-h-[160px]">
            {bootLines.map((line, i) => (
              <div key={i} className="animate-fade-in" style={{ animationDelay: `${i * 0.1}s` }}>
                <span className={line?.includes('ready') ? 'text-accent-green' : 'text-text-secondary'}>{line}</span>
              </div>
            ))}
            {bootLines.length > 0 && (
              <span className="inline-block w-2 h-4 bg-accent-cyan animate-pulse ml-1" />
            )}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-3 gap-4">
          {[
            { label: 'Log Sources', value: '5+' },
            { label: 'Detection Rules', value: '12' },
            { label: 'MITRE Techniques', value: '7+' },
          ].map(item => (
            <div key={item.label} className="text-center p-4 rounded-lg bg-bg-secondary border border-border-primary">
              <div className="text-2xl font-display font-bold text-accent-cyan">{item.value}</div>
              <div className="text-xs text-text-muted mt-1">{item.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Right side - login form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-3 mb-8 lg:hidden">
            <Shield className="w-8 h-8 text-accent-cyan" />
            <h1 className="font-display text-2xl font-bold">SIEM Platform</h1>
          </div>

          <div className="siem-card p-8">
            <div className="mb-8">
              <h2 className="font-display text-xl font-semibold text-text-primary">Authenticate</h2>
              <p className="text-text-secondary text-sm mt-1">Enter your credentials to access the SOC dashboard</p>
            </div>

            {error && (
              <div className="mb-6 flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1.5 uppercase tracking-wider">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  className="w-full bg-bg-secondary border border-border-primary rounded-lg px-4 py-3 text-text-primary font-mono text-sm
                    focus:outline-none focus:border-accent-cyan/50 focus:ring-1 focus:ring-accent-cyan/20 transition-colors"
                  placeholder="username"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1.5 uppercase tracking-wider">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full bg-bg-secondary border border-border-primary rounded-lg px-4 py-3 pr-10 text-text-primary font-mono text-sm
                      focus:outline-none focus:border-accent-cyan/50 focus:ring-1 focus:ring-accent-cyan/20 transition-colors"
                    placeholder="••••••••"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-lg bg-accent-cyan/10 border border-accent-cyan/30 text-accent-cyan font-medium
                  hover:bg-accent-cyan/20 hover:border-accent-cyan/50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed
                  focus:outline-none focus:ring-2 focus:ring-accent-cyan/30"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-accent-cyan/30 border-t-accent-cyan rounded-full animate-spin" />
                    Authenticating...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <Terminal className="w-4 h-4" />
                    Access SOC Dashboard
                  </span>
                )}
              </button>
            </form>

            <div className="mt-6 pt-6 border-t border-border-primary">
              <p className="text-xs text-text-muted text-center mb-3">Demo credentials</p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { role: 'Admin', u: 'admin', p: 'admin123' },
                  { role: 'Analyst', u: 'analyst', p: 'analyst123' },
                ].map(cred => (
                  <button
                    key={cred.u}
                    onClick={() => { setUsername(cred.u); setPassword(cred.p) }}
                    className="p-2.5 rounded-lg bg-bg-secondary border border-border-primary hover:border-accent-cyan/30 transition-colors text-left"
                  >
                    <div className="text-xs font-medium text-text-primary">{cred.role}</div>
                    <div className="text-xs text-text-muted font-mono">{cred.u} / {cred.p}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
