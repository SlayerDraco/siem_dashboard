'use client'
import { useState, useEffect } from 'react'
import { Terminal, Play, Zap, AlertTriangle, CheckCircle } from 'lucide-react'
import Sidebar from '@/components/dashboard/Sidebar'
import { getScenarios, runSimulation, runFullAttack } from '@/lib/api'
import { useAuthStore } from '@/store/auth'
import { useRouter } from 'next/navigation'

interface Scenario {
  id: string
  name: string
  description: string
}

interface RunResult {
  scenario: string
  count: number
  error?: string
}

export default function SimulationPage() {
  const { isAuthenticated, loadFromStorage } = useAuthStore()
  const router = useRouter()
  const [scenarios, setScenarios] = useState<Scenario[]>([])
  const [runningScenario, setRunningScenario] = useState<string | null>(null)
  const [results, setResults] = useState<RunResult[]>([])
  const [options, setOptions] = useState<Record<string, Record<string, string>>>({})

  useEffect(() => { loadFromStorage() }, [loadFromStorage])
  useEffect(() => { if (!isAuthenticated) router.replace('/login') }, [isAuthenticated, router])
  useEffect(() => {
    getScenarios().then(res => setScenarios(res.data.scenarios || [])).catch(() => {})
  }, [])

  async function handleRunScenario(scenarioId: string) {
    setRunningScenario(scenarioId)
    try {
      const opts = options[scenarioId] || {}
      const params: Record<string, unknown> = {}
      if (opts.attacker_ip) params.attacker_ip = opts.attacker_ip
      if (opts.target_ip) params.target_ip = opts.target_ip
      if (opts.count) params.count = parseInt(opts.count)
      if (opts.attempts) params.attempts = parseInt(opts.attempts)

      const res = await runSimulation(scenarioId, params)
      setResults(prev => [{ scenario: scenarioId, count: res.data.log_count }, ...prev])
    } catch (e: any) {
      setResults(prev => [{ scenario: scenarioId, count: 0, error: e.message }, ...prev])
    } finally {
      setRunningScenario(null)
    }
  }

  async function handleFullAttack() {
    setRunningScenario('full_attack')
    try {
      const res = await runFullAttack()
      setResults(prev => [{ scenario: 'Full Attack Chain', count: res.data.total_logs }, ...prev])
    } catch (e: any) {
      setResults(prev => [{ scenario: 'Full Attack Chain', count: 0, error: e.message }, ...prev])
    } finally {
      setRunningScenario(null)
    }
  }

  const SCENARIO_ICONS: Record<string, string> = {
    ssh_brute_force: '🔐',
    web_attack: '🌐',
    port_scan: '🔍',
    privilege_escalation: '⚡',
    normal_traffic: '📊',
  }

  const SCENARIO_SEVERITY: Record<string, string> = {
    ssh_brute_force: 'text-accent-orange',
    web_attack: 'text-accent-red',
    port_scan: 'text-accent-yellow',
    privilege_escalation: 'text-accent-red',
    normal_traffic: 'text-accent-green',
  }

  return (
    <div className="flex h-screen overflow-hidden bg-bg-primary">
      <Sidebar />
      <main className="flex-1 overflow-y-auto ml-16 lg:ml-56">
        <div className="px-6 py-4 border-b border-border-primary flex items-center gap-2">
          <Terminal className="w-5 h-5 text-accent-cyan" />
          <h1 className="font-display text-xl font-bold">Attack Simulation</h1>
        </div>

        <div className="p-6 space-y-6">
          {/* Warning */}
          <div className="flex items-start gap-3 p-4 rounded-lg bg-accent-yellow/5 border border-accent-yellow/20">
            <AlertTriangle className="w-5 h-5 text-accent-yellow shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-accent-yellow">Simulation Mode</p>
              <p className="text-xs text-text-secondary mt-1">
                These scenarios generate realistic log events to test detection rules and demonstrate the SIEM capabilities.
                All events are tagged with <code className="font-mono bg-bg-secondary px-1 rounded">simulation</code> and pushed through the full pipeline.
              </p>
            </div>
          </div>

          {/* Full attack chain */}
          <div className="siem-card p-5 border-accent-red/20">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Zap className="w-5 h-5 text-accent-red" />
                  <h3 className="font-medium text-text-primary">Full Attack Chain</h3>
                  <span className="text-[10px] font-mono border border-accent-red/30 text-accent-red rounded px-1.5 py-0.5 uppercase">critical</span>
                </div>
                <p className="text-sm text-text-secondary">
                  Runs all scenarios in sequence: port scan → SSH brute force → privilege escalation → web attack.
                  Triggers multiple detection rules and generates a series of correlated alerts.
                </p>
              </div>
              <button
                onClick={handleFullAttack}
                disabled={runningScenario !== null}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent-red/10 border border-accent-red/30 text-accent-red text-sm
                  hover:bg-accent-red/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0 ml-4"
              >
                {runningScenario === 'full_attack' ? (
                  <span className="w-4 h-4 border-2 border-accent-red/30 border-t-accent-red rounded-full animate-spin" />
                ) : <Play className="w-4 h-4" />}
                {runningScenario === 'full_attack' ? 'Running...' : 'Launch'}
              </button>
            </div>
          </div>

          {/* Individual scenarios */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {scenarios.map(scenario => (
              <div key={scenario.id} className="siem-card p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{SCENARIO_ICONS[scenario.id] || '⚙️'}</span>
                      <h3 className={`font-medium ${SCENARIO_SEVERITY[scenario.id] || 'text-text-primary'}`}>{scenario.name}</h3>
                    </div>
                    <p className="text-xs text-text-muted mt-1">{scenario.description}</p>
                  </div>
                </div>

                {/* Options */}
                <div className="grid grid-cols-2 gap-2 mb-3">
                  {['attacker_ip', 'target_ip'].map(field => (
                    <div key={field}>
                      <label className="block text-[10px] text-text-muted mb-1 uppercase">{field.replace('_', ' ')}</label>
                      <input
                        type="text"
                        placeholder="random"
                        value={options[scenario.id]?.[field] || ''}
                        onChange={e => setOptions(prev => ({
                          ...prev,
                          [scenario.id]: { ...(prev[scenario.id] || {}), [field]: e.target.value }
                        }))}
                        className="w-full bg-bg-secondary border border-border-primary rounded px-2 py-1.5 text-xs font-mono text-text-primary
                          focus:outline-none focus:border-accent-cyan/50 placeholder:text-text-muted"
                      />
                    </div>
                  ))}
                </div>

                <button
                  onClick={() => handleRunScenario(scenario.id)}
                  disabled={runningScenario !== null}
                  className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-bg-secondary border border-border-primary
                    text-text-secondary text-sm hover:text-text-primary hover:border-accent-cyan/30 transition-colors
                    disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {runningScenario === scenario.id ? (
                    <span className="w-4 h-4 border-2 border-text-muted/30 border-t-text-muted rounded-full animate-spin" />
                  ) : <Play className="w-4 h-4" />}
                  {runningScenario === scenario.id ? 'Generating logs...' : 'Run Scenario'}
                </button>
              </div>
            ))}
          </div>

          {/* Run history */}
          {results.length > 0 && (
            <div className="siem-card p-4">
              <h3 className="text-sm font-medium text-text-primary mb-3">Execution Log</h3>
              <div className="space-y-2">
                {results.map((r, i) => (
                  <div key={i} className="flex items-center gap-3 text-sm">
                    {r.error ? (
                      <span className="text-accent-red">✗</span>
                    ) : (
                      <CheckCircle className="w-4 h-4 text-accent-green" />
                    )}
                    <span className="text-text-secondary">{r.scenario}</span>
                    {r.error ? (
                      <span className="text-xs text-accent-red ml-auto">{r.error}</span>
                    ) : (
                      <span className="text-xs text-accent-green ml-auto">{r.count} events queued</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
