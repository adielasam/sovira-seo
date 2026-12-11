'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { User } from '@supabase/supabase-js'
import {
  ShieldCheck,
  Plus,
  LogOut,
  Monitor,
  RefreshCw,
  Search,
  ChevronRight,
  Cpu,
  HardDrive,
  Trash2,
  Power,
  MemoryStick,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  KeyRound,
  Copy,
  Check,
  X,
  Unplug,
  Download,
  MapPin,
  ExternalLink,
  Fingerprint,
  Lock,
  BatteryCharging,
  ShieldAlert,
  Wifi,
  Zap,
} from 'lucide-react'
import {
  HealthRing,
  getScoreColor,
  type PcDevice,
} from './_components/HealthRing'
import { StorageDoctorPanel } from './_components/StorageDoctorPanel'

function formatRelative(iso?: string | null) {
  if (!iso) return 'Never'
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (diffSec < 15) return 'Just now'
  if (diffSec < 60) return `${diffSec}s ago`
  const mins = Math.floor(diffSec / 60)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  return `${hrs}h ago`
}

async function apiJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`)
  }
  return data as T
}

export default function PcDoctorDashboard() {
  const [supabase] = useState(() => createClient())
  const [user, setUser] = useState<User | null>(null)
  const [booting, setBooting] = useState(true)

  // Auth form
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [authMessage, setAuthMessage] = useState<string | null>(null)
  const [authLoading, setAuthLoading] = useState(false)

  // Fleet state
  const [pcs, setPcs] = useState<PcDevice[]>([])
  const [apiWarning, setApiWarning] = useState<string | null>(null)
  const [selectedPcId, setSelectedPcId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  // Pairing modal state
  const [showAddModal, setShowAddModal] = useState(false)
  const [pcLabel, setPcLabel] = useState('')
  const [pairCode, setPairCode] = useState<string | null>(null)
  const [pairExpiresAt, setPairExpiresAt] = useState<string | null>(null)
  const [pairSecondsLeft, setPairSecondsLeft] = useState(0)
  const [pairLoading, setPairLoading] = useState(false)
  const [pairError, setPairError] = useState<string | null>(null)
  const [copiedCode, setCopiedCode] = useState(false)

  // Detail action state
  const [sendingCmd, setSendingCmd] = useState<'scan' | 'clean_junk' | 'restart' | null>(null)
  const [confirmRestart, setConfirmRestart] = useState(false)
  const [confirmTheftLock, setConfirmTheftLock] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [showStartupApps, setShowStartupApps] = useState(false)
  const [actionFeedback, setActionFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const loadPcs = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true)
    try {
      const data = await apiJson<{ pcs: PcDevice[] }>('/api/pc-doctor/pcs')
      setPcs(data.pcs || [])
      setApiWarning(null)
    } catch (err) {
      if (!silent) {
        setApiWarning(err instanceof Error ? err.message : 'Unable to load PCs')
      }
    } finally {
      if (!silent) setRefreshing(false)
    }
  }, [])

  // Prefill email from landing page query param & check Supabase session
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const qEmail = params.get('email')
      if (qEmail) setEmail(qEmail)
    }

    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (data.user) {
          setUser(data.user)
          return loadPcs(false)
        }
      })
      .finally(() => setBooting(false))

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        loadPcs(true)
      } else {
        setPcs([])
        setSelectedPcId(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [supabase, loadPcs])

  // Auto-refresh every 5 seconds while logged in
  useEffect(() => {
    if (!user) return
    const timer = setInterval(() => loadPcs(true), 5000)
    return () => clearInterval(timer)
  }, [user, loadPcs])

  // Pairing code countdown
  useEffect(() => {
    if (!pairExpiresAt) return
    const tick = () => {
      const diff = Math.max(0, Math.floor((new Date(pairExpiresAt).getTime() - Date.now()) / 1000))
      setPairSecondsLeft(diff)
    }
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [pairExpiresAt])

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    setAuthMessage(null)
    setAuthLoading(true)
    try {
      if (authMode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        if (!data.session) {
          setAuthMessage('Account created! Check your email to confirm, then sign in.')
          setAuthMode('login')
        }
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setAuthLoading(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setUser(null)
    setPcs([])
    setSelectedPcId(null)
  }

  const openPairingModal = () => {
    setPcLabel('')
    setPairCode(null)
    setPairExpiresAt(null)
    setPairError(null)
    setCopiedCode(false)
    setShowAddModal(true)
  }

  const generateCode = async () => {
    setPairLoading(true)
    setPairError(null)
    try {
      const res = await apiJson<{ code: string; expiresAt: string }>(
        '/api/pc-doctor/pairing-codes',
        {
          method: 'POST',
          body: JSON.stringify({ label: pcLabel }),
        }
      )
      setPairCode(res.code)
      setPairExpiresAt(res.expiresAt)
    } catch (err) {
      setPairError(err instanceof Error ? err.message : 'Failed to create pairing code')
    } finally {
      setPairLoading(false)
    }
  }

  const copyCode = async () => {
    if (!pairCode) return
    try {
      await navigator.clipboard.writeText(pairCode)
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 1800)
    } catch {
      // ignore clipboard restrictions
    }
  }

  const sendCommand = async (
    pcId: string,
    type: 'scan' | 'clean_junk' | 'restart',
    payload?: Record<string, unknown>
  ) => {
    setSendingCmd(type)
    setActionFeedback(null)
    try {
      await apiJson(`/api/pc-doctor/pcs/${pcId}/commands`, {
        method: 'POST',
        body: JSON.stringify(payload ? { type, payload } : { type }),
      })
      const labels = {
        scan:
          payload?.mode === 'locate_pc'
            ? 'Find My PC ping sent — live coordinates will update in seconds.'
            : payload?.mode === 'lock_and_alarm'
            ? 'Remote Theft Lock & Alarm sent — Windows screen will lock and sound alarm!'
            : payload?.mode === 'pre_exam_lab_mode'
            ? 'Pre-Exam Lab Mode queued — boosting RAM, cleaning junk, and verifying security!'
            : payload?.mode === 'deep_storage'
            ? 'Deep Storage & Duplicate scan queued — results will appear below in a few seconds.'
            : 'Scan Now queued — Windows agent will report fresh health in seconds.',
        clean_junk:
          payload?.mode === 'approved_cleanup'
            ? 'Owner-approved cleanup sent — Windows agent is freeing space now!'
            : 'Clean Junk queued — temporary files will be removed safely.',
        restart: 'Restart PC command sent — Windows will restart cleanly.',
      }
      setActionFeedback({ type: 'ok', text: labels[type] })
      await loadPcs(true)
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to send command',
      })
    } finally {
      setSendingCmd(null)
      setConfirmRestart(false)
      setConfirmTheftLock(false)
    }
  }

  const removePc = async (pcId: string) => {
    try {
      await apiJson(`/api/pc-doctor/pcs/${pcId}`, { method: 'DELETE' })
      setConfirmRemove(false)
      setSelectedPcId(null)
      await loadPcs(true)
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not disconnect PC',
      })
    }
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070B14]">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
          <p className="text-sm font-semibold">Loading Sovira PC Doctor...</p>
        </div>
      </div>
    )
  }

  // --- LOGIN / REGISTER SCREEN ---
  if (!user) {
    return (
      <div className="min-h-screen bg-[#070B14] flex flex-col justify-center px-5 py-10">
        <div className="w-full max-w-md mx-auto">
          <div className="text-center mb-8">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center shadow-xl shadow-blue-600/30 mb-4">
              <ShieldCheck className="w-9 h-9 text-white" />
            </div>
            <h1 className="text-3xl font-black text-white tracking-tight">Sovira PC Doctor</h1>
            <p className="text-sm text-slate-400 mt-1.5">
              iPhone Remote Control &amp; Windows Health Monitor
            </p>
          </div>

          <div className="rounded-3xl bg-[#0F172A] border border-slate-800 p-6 shadow-2xl">
            <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-slate-950 border border-slate-800 mb-6">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login')
                  setAuthError(null)
                }}
                className={`py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                  authMode === 'login' ? 'bg-blue-600 text-white' : 'text-slate-400'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register')
                  setAuthError(null)
                }}
                className={`py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                  authMode === 'register' ? 'bg-blue-600 text-white' : 'text-slate-400'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleAuth} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Sovira Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@sovira.com.ng"
                  className="w-full rounded-2xl bg-slate-950 border border-slate-700 px-4 py-4 text-base text-white focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-2xl bg-slate-950 border border-slate-700 px-4 py-4 text-base text-white focus:border-blue-500 outline-none"
                />
              </div>

              {authError && (
                <div className="rounded-2xl bg-rose-500/15 border border-rose-500/30 px-4 py-3 text-xs font-semibold text-rose-300">
                  {authError}
                </div>
              )}

              {authMessage && (
                <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/30 px-4 py-3 text-xs font-semibold text-emerald-300">
                  {authMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full min-h-[58px] rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] disabled:opacity-60 font-extrabold text-base text-white shadow-lg shadow-blue-600/25 transition-all cursor-pointer"
              >
                {authLoading
                  ? 'Please wait...'
                  : authMode === 'register'
                  ? 'Start Free Trial Account'
                  : 'Sign In to PC Doctor'}
              </button>
            </form>
          </div>

          <p className="text-center text-xs text-slate-500 mt-6">
            Use your existing Sovira account or create a free one.{' '}
            <a href="https://www.sovira.com.ng/pc-doctor" className="text-blue-400 hover:underline">
              Learn more
            </a>
          </p>
        </div>
      </div>
    )
  }

  // --- MAIN DASHBOARD ---
  const selectedPc = pcs.find((p) => p.id === selectedPcId) || null
  const onlineCount = pcs.filter((p) => p.online).length
  const scoredPcs = pcs.filter((p) => typeof p.metrics?.healthScore === 'number')
  const avgHealth = scoredPcs.length
    ? Math.round(
        scoredPcs.reduce((sum, p) => sum + (p.metrics?.healthScore || 0), 0) / scoredPcs.length
      )
    : null

  const filteredPcs = pcs.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.hostname.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const pairMins = Math.floor(pairSecondsLeft / 60)
  const pairSecs = String(pairSecondsLeft % 60).padStart(2, '0')

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 pb-10">
      <div className="max-w-lg mx-auto px-4 pt-5 pb-8">
        {/* Header */}
        <header className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-blue-600/25">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-black text-white leading-tight">Sovira PC Doctor</span>
                {(user.email?.toLowerCase() === 'adielasam2015@gmail.com' ||
                  user.id === 'f6e15a16-757b-4fa6-8b71-56254ebddfc5') && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Pro Forever
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-400 truncate max-w-[190px]">{user.email}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user.email?.toLowerCase() === 'adielasam2015@gmail.com' && (
              <a
                href="/pc-doctor-app/admin"
                className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs font-extrabold text-amber-300 hover:bg-amber-500/25"
              >
                Admin Keys
              </a>
            )}
            <button
              type="button"
              onClick={() => loadPcs(false)}
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 active:scale-95 cursor-pointer"
              aria-label="Refresh PCs"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-blue-400' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 active:scale-95 cursor-pointer"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {apiWarning && (
          <div className="mb-5 rounded-2xl bg-amber-500/15 border border-amber-500/35 p-4 text-xs text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{apiWarning}</span>
          </div>
        )}

        {selectedPc ? (
          /* PC DETAIL & REMOTE CONTROL VIEW */
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedPcId(null)
                  setActionFeedback(null)
                  setShowStartupApps(false)
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 border border-slate-800 px-4 py-3 text-sm font-bold text-slate-200 active:scale-95 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                My PCs
              </button>

              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border ${
                    selectedPc.online
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      selectedPc.online ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                    }`}
                  />
                  {selectedPc.online ? 'Online' : 'Offline'}
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmRemove(true)}
                  className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 cursor-pointer"
                  title="Disconnect PC"
                >
                  <Unplug className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Health Score Hero */}
            <div className="rounded-3xl bg-[#0F172A] border border-slate-800 p-6 shadow-xl">
              <div className="flex flex-col items-center text-center">
                <h1 className="text-2xl font-black text-white">{selectedPc.name}</h1>
                <p className="text-xs text-slate-400 mt-1">
                  {selectedPc.hostname} • {selectedPc.osVersion}
                </p>

                <div className="my-5">
                  <HealthRing score={selectedPc.metrics?.healthScore} size="lg" />
                </div>

                <span
                  className={`px-3.5 py-1 rounded-full text-xs font-bold border ${
                    getScoreColor(selectedPc.metrics?.healthScore).badge
                  }`}
                >
                  {getScoreColor(selectedPc.metrics?.healthScore).label}
                </span>

                {/* Health Score Guide Legend */}
                <div className="flex flex-wrap items-center justify-center gap-1.5 mt-3 text-[10px] font-bold">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
                    80–100 Normal
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">
                    55–79 Fair
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300">
                    0–54 Needs Clean
                  </span>
                </div>

                <p className="text-xs text-slate-500 mt-3 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Last sync: {formatRelative(selectedPc.lastSeenAt)} (auto-checks every 60s)
                </p>
              </div>

              {selectedPc.metrics?.issues && selectedPc.metrics.issues.length > 0 && (
                <div className="mt-5 rounded-2xl bg-amber-500/10 border border-amber-500/25 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
                    <AlertTriangle className="w-4 h-4" />
                    Doctor Findings
                  </div>
                  {selectedPc.metrics.issues.map((issue, idx) => (
                    <p key={idx} className="text-xs text-amber-100/90">
                      • {issue}
                    </p>
                  ))}
                </div>
              )}
            </div>

            {actionFeedback && (
              <div
                className={`rounded-2xl px-4 py-3.5 text-sm font-semibold border flex items-center gap-2.5 ${
                  actionFeedback.type === 'ok'
                    ? 'bg-blue-500/15 border-blue-500/30 text-blue-200'
                    : 'bg-rose-500/15 border-rose-500/30 text-rose-200'
                }`}
              >
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{actionFeedback.text}</span>
              </div>
            )}

            {/* 3 BIG IPHONE ACTION BUTTONS */}
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400 px-1">
                Remote Actions
              </h2>

              <button
                type="button"
                disabled={sendingCmd !== null}
                onClick={() => sendCommand(selectedPc.id, 'scan')}
                className="w-full min-h-[64px] rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] disabled:opacity-60 text-white font-extrabold text-lg shadow-lg shadow-blue-600/25 flex items-center justify-center gap-3 transition-all cursor-pointer"
              >
                <RefreshCw className={`w-6 h-6 ${sendingCmd === 'scan' ? 'animate-spin' : ''}`} />
                {sendingCmd === 'scan' ? 'Sending Scan...' : 'Scan Now'}
              </button>

              <button
                type="button"
                disabled={sendingCmd !== null}
                onClick={() => sendCommand(selectedPc.id, 'clean_junk')}
                className="w-full min-h-[64px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-60 text-white font-extrabold text-lg shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-3 transition-all cursor-pointer"
              >
                <Trash2 className="w-6 h-6" />
                {sendingCmd === 'clean_junk'
                  ? 'Cleaning Temp Files...'
                  : `Clean Junk${selectedPc.metrics ? ` (${selectedPc.metrics.tempFilesMb} MB)` : ''}`}
              </button>

              <button
                type="button"
                disabled={sendingCmd !== null}
                onClick={() => sendCommand(selectedPc.id, 'scan', { mode: 'pre_exam_lab_mode' })}
                className="w-full min-h-[58px] rounded-2xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 active:scale-[0.98] disabled:opacity-60 text-indigo-200 font-extrabold text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer"
              >
                <Zap className="w-5 h-5" />
                Pre-Exam Lab Mode (Boost + Clean + Check)
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={sendingCmd !== null}
                  onClick={() => setConfirmTheftLock(true)}
                  className="min-h-[58px] rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 active:scale-[0.98] disabled:opacity-60 text-amber-200 font-extrabold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  Lock &amp; Alarm
                </button>

                <button
                  type="button"
                  disabled={sendingCmd !== null}
                  onClick={() => setConfirmRestart(true)}
                  className="min-h-[58px] rounded-2xl bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/50 active:scale-[0.98] disabled:opacity-60 text-rose-300 font-extrabold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Power className="w-4 h-4" />
                  Restart PC
                </button>
              </div>
            </div>

            {/* FIND MY PC — ANTI-THEFT LOCATION & HARDWARE DNA CARD */}
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">
                  Find My PC &amp; Hardware DNA
                </h2>
                <button
                  type="button"
                  disabled={sendingCmd !== null}
                  onClick={() => sendCommand(selectedPc.id, 'scan', { mode: 'locate_pc' })}
                  className="text-xs font-bold text-cyan-400 hover:text-cyan-300 disabled:opacity-50 cursor-pointer"
                >
                  Locate Now
                </button>
              </div>

              <div className="rounded-3xl bg-[#0F172A] border border-slate-800 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-white truncate">
                        {selectedPc.metrics?.location
                          ? [
                              selectedPc.metrics.location.city,
                              selectedPc.metrics.location.region,
                              selectedPc.metrics.location.country,
                            ]
                              .filter(Boolean)
                              .join(', ') || 'Location Pending'
                          : 'Waiting for v1.3.0 location sync'}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">
                        {selectedPc.metrics?.location
                          ? `${selectedPc.metrics.location.source} • IP ${selectedPc.metrics.location.publicIp || '--'}`
                          : 'Tap "Locate Now" to ping PC coordinates'}
                      </div>
                      {selectedPc.metrics?.location?.latitude != null &&
                        selectedPc.metrics?.location?.longitude != null && (
                          <div className="text-[11px] font-mono text-cyan-300 mt-1">
                            {Number(selectedPc.metrics.location.latitude).toFixed(5)},{' '}
                            {Number(selectedPc.metrics.location.longitude).toFixed(5)}
                          </div>
                        )}
                    </div>
                  </div>
                </div>

                {selectedPc.metrics?.location?.mapsUrl && (
                  <a
                    href={selectedPc.metrics.location.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[48px] rounded-2xl bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-cyan-200 font-bold text-sm flex items-center justify-center gap-2 transition-all"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open Live Location on Google Maps
                  </a>
                )}

                {selectedPc.metrics?.wifiTransfer?.running && selectedPc.metrics.wifiTransfer.url && (
                  <div className="pt-3 border-t border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
                        <Wifi className="w-4 h-4" /> Wi-Fi File Transfer Active
                      </span>
                      <span className="font-mono font-bold text-cyan-300">
                        PIN: {selectedPc.metrics.wifiTransfer.pin}
                      </span>
                    </div>
                    <a
                      href={selectedPc.metrics.wifiTransfer.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[44px] rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center justify-center gap-2"
                    >
                      Open Phone ↔ PC Transfer ({selectedPc.metrics.wifiTransfer.url})
                    </a>
                  </div>
                )}

                {(selectedPc.metrics?.batteryThermal || selectedPc.metrics?.securitySmart) && (
                  <div className="pt-3 border-t border-slate-800 grid grid-cols-2 gap-2.5 text-xs">
                    {selectedPc.metrics?.batteryThermal && (
                      <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                        <div className="text-slate-400 flex items-center gap-1.5 font-semibold">
                          <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" /> Battery &amp; Heat
                        </div>
                        <div className="text-white font-bold mt-1">
                          {selectedPc.metrics.batteryThermal.hasBattery
                            ? `${selectedPc.metrics.batteryThermal.chargePercent ?? '--'}% • Wear ${
                                selectedPc.metrics.batteryThermal.wearPercent ?? '--'
                              }%`
                            : 'Desktop AC Power'}
                        </div>
                        {selectedPc.metrics.batteryThermal.cpuTempC != null && (
                          <div className="text-[11px] text-slate-400">
                            Temp: {selectedPc.metrics.batteryThermal.cpuTempC}°C
                          </div>
                        )}
                      </div>
                    )}
                    {selectedPc.metrics?.securitySmart && (
                      <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                        <div className="text-slate-400 flex items-center gap-1.5 font-semibold">
                          <ShieldAlert className="w-3.5 h-3.5 text-blue-400" /> Disk &amp; Security
                        </div>
                        <div className="text-white font-bold mt-1">
                          SMART: {selectedPc.metrics.securitySmart.diskHealthStatus || 'Healthy'}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Defender:{' '}
                          {selectedPc.metrics.securitySmart.defenderRealtimeEnabled === false
                            ? 'Off'
                            : 'Active'}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {selectedPc.metrics?.pcDna && (
                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-400 truncate">
                      <Fingerprint className="w-4 h-4 text-indigo-400 shrink-0" />
                      <span className="truncate font-mono">
                        DNA: {selectedPc.metrics.pcDna.hardwareUuid}
                      </span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 font-bold shrink-0">
                      {selectedPc.metrics.pcDna.appsCount} apps backed up
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* STORAGE DOCTOR & DUPLICATE FINDER (WITH OWNER PERMISSION) */}
            <StorageDoctorPanel
              pcName={selectedPc.name}
              diskFreeGb={selectedPc.metrics?.diskFreeGb}
              diskTotalGb={selectedPc.metrics?.diskTotalGb}
              diskUsagePercent={selectedPc.metrics?.diskUsagePercent}
              report={selectedPc.metrics?.storageReport}
              busy={sendingCmd !== null}
              onTriggerDeepScan={() =>
                sendCommand(selectedPc.id, 'scan', { mode: 'deep_storage' })
              }
              onApproveCleanup={({ categories, filePaths }) =>
                sendCommand(selectedPc.id, 'clean_junk', {
                  mode: 'approved_cleanup',
                  categories,
                  filePaths,
                })
              }
            />

            {/* LIVE SYSTEM METRICS */}
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400 px-1">
                Live Diagnostics
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold">
                    <Cpu className="w-4 h-4 text-blue-400" /> CPU Usage
                  </div>
                  <div className="mt-2 text-2xl font-black text-white">
                    {selectedPc.metrics ? `${selectedPc.metrics.cpuUsagePercent}%` : '--'}
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all"
                      style={{ width: `${selectedPc.metrics?.cpuUsagePercent || 0}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold">
                    <MemoryStick className="w-4 h-4 text-cyan-400" /> RAM Usage
                  </div>
                  <div className="mt-2 text-2xl font-black text-white">
                    {selectedPc.metrics ? `${selectedPc.metrics.ramUsagePercent}%` : '--'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {selectedPc.metrics
                      ? `${selectedPc.metrics.ramUsedGb} / ${selectedPc.metrics.ramTotalGb} GB`
                      : 'Waiting for scan'}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold">
                    <HardDrive className="w-4 h-4 text-indigo-400" /> Disk (C:)
                  </div>
                  <div className="mt-2 text-2xl font-black text-white">
                    {selectedPc.metrics ? `${selectedPc.metrics.diskFreeGb} GB` : '--'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {selectedPc.metrics
                      ? `Free (${selectedPc.metrics.diskUsagePercent}% used)`
                      : 'Waiting for scan'}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold">
                    <Trash2 className="w-4 h-4 text-amber-400" /> Temp Junk
                  </div>
                  <div className="mt-2 text-2xl font-black text-white">
                    {selectedPc.metrics ? `${selectedPc.metrics.tempFilesMb} MB` : '--'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {selectedPc.metrics
                      ? `${selectedPc.metrics.tempFilesCount.toLocaleString()} temp files`
                      : 'Waiting for scan'}
                  </div>
                </div>
              </div>

              {/* Startup Apps Expandable */}
              <div className="rounded-2xl bg-[#0F172A] border border-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowStartupApps(!showStartupApps)}
                  className="w-full p-4 flex items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center">
                      <Layers className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Startup Apps</div>
                      <div className="text-xs text-slate-400">
                        {selectedPc.metrics
                          ? `${selectedPc.metrics.startupAppsCount} apps launch at boot`
                          : 'Waiting for scan'}
                      </div>
                    </div>
                  </div>
                  {showStartupApps ? (
                    <ChevronUp className="w-5 h-5 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-400" />
                  )}
                </button>

                {showStartupApps && (
                  <div className="px-4 pb-4 border-t border-slate-800 pt-3">
                    {selectedPc.metrics?.startupApps && selectedPc.metrics.startupApps.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {selectedPc.metrics.startupApps.map((appName, i) => (
                          <span
                            key={i}
                            className="text-xs px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300"
                          >
                            {appName}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">No startup apps reported yet.</p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* COMMAND ACTIVITY LOG */}
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400 px-1">
                Remote Activity Log
              </h2>
              <div className="rounded-2xl bg-[#0F172A] border border-slate-800 divide-y divide-slate-800/80">
                {selectedPc.recentCommands.length === 0 ? (
                  <p className="p-5 text-xs text-slate-500 text-center">
                    No remote actions sent yet. Tap Scan Now or Clean Junk above!
                  </p>
                ) : (
                  selectedPc.recentCommands.slice(0, 8).map((cmd) => (
                    <div key={cmd.id} className="p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white capitalize">
                            {cmd.type.replace('_', ' ')}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              cmd.status === 'completed'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : cmd.status === 'failed'
                                ? 'bg-rose-500/15 text-rose-300'
                                : 'bg-blue-500/15 text-blue-300 animate-pulse'
                            }`}
                          >
                            {cmd.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{cmd.message}</p>
                      </div>
                      <span className="text-[11px] text-slate-500 shrink-0">
                        {formatRelative(cmd.updatedAt)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          /* PC FLEET LIST VIEW */
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-3.5 text-center">
                <div className="text-2xl font-black text-white">{pcs.length}</div>
                <div className="text-[11px] font-semibold text-slate-400 mt-0.5">Total PCs</div>
              </div>
              <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-3.5 text-center">
                <div className="text-2xl font-black text-emerald-400">{onlineCount}</div>
                <div className="text-[11px] font-semibold text-slate-400 mt-0.5">Online Now</div>
              </div>
              <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-3.5 text-center">
                <div className="text-2xl font-black text-cyan-400">
                  {avgHealth === null ? '--' : avgHealth}
                </div>
                <div className="text-[11px] font-semibold text-slate-400 mt-0.5">Avg Health</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={openPairingModal}
                className="w-full min-h-[60px] rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-extrabold text-base shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Plus className="w-5 h-5" />
                Connect New PC
              </button>

              <a
                href="/api/pc-doctor/download"
                className="w-full min-h-[60px] rounded-2xl bg-[#0F172A] hover:bg-slate-800 border border-slate-700 active:scale-[0.98] text-cyan-300 font-extrabold text-sm flex items-center justify-center gap-2 transition-all"
              >
                <Download className="w-5 h-5" />
                Download Windows Agent (.exe)
              </a>
            </div>

            {pcs.length > 2 && (
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search PCs (e.g. LAB-PC-04)..."
                  className="w-full rounded-2xl bg-[#0F172A] border border-slate-800 pl-11 pr-4 py-3.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 outline-none"
                />
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">
                  My Paired PCs
                </h2>
                <span className="text-[11px] text-slate-500">Tap any PC to control</span>
              </div>

              {filteredPcs.length === 0 ? (
                <div className="rounded-3xl bg-[#0F172A] border border-dashed border-slate-700 p-8 text-center space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-800/80 flex items-center justify-center text-slate-400">
                    <Monitor className="w-7 h-7" />
                  </div>
                  <h3 className="text-lg font-bold text-white">No Windows PCs paired yet</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Tap <strong>Connect New Windows PC</strong> above to generate a secure 6-character pairing code, then enter it in the Windows Desktop Agent.
                  </p>
                </div>
              ) : (
                filteredPcs.map((pc) => (
                  <button
                    key={pc.id}
                    type="button"
                    onClick={() => setSelectedPcId(pc.id)}
                    className="w-full text-left rounded-3xl bg-[#0F172A] border border-slate-800 hover:border-blue-500/40 active:scale-[0.99] p-4 flex items-center gap-4 transition-all cursor-pointer"
                  >
                    <HealthRing score={pc.metrics?.healthScore} size="sm" />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            pc.online ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                          }`}
                        />
                        <span className="text-base font-extrabold text-white truncate">
                          {pc.name}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 truncate mt-0.5">{pc.hostname}</div>

                      {pc.metrics ? (
                        <div className="flex flex-wrap items-center gap-2 mt-2.5 text-[11px] text-slate-300">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800">
                            <Cpu className="w-3 h-3 text-blue-400" />
                            {pc.metrics.cpuUsagePercent}%
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800">
                            <HardDrive className="w-3 h-3 text-indigo-400" />
                            {pc.metrics.diskFreeGb} GB free
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800">
                            <Trash2 className="w-3 h-3 text-amber-400" />
                            {pc.metrics.tempFilesMb} MB
                          </span>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500 mt-2">
                          Waiting for first 60-second scan...
                        </p>
                      )}
                    </div>

                    <ChevronRight className="w-5 h-5 text-slate-500 shrink-0" />
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* ADD PC PAIRING MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0F172A] border border-slate-800 p-6 pb-8 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-white">Connect Windows PC</h2>
                  <p className="text-xs text-slate-400">Owner-verified pairing code</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-2.5 rounded-full bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!pairCode ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-2">
                    PC Label (Optional — e.g. CBT-LAB-01 or Office Laptop)
                  </label>
                  <input
                    type="text"
                    value={pcLabel}
                    onChange={(e) => setPcLabel(e.target.value)}
                    placeholder="e.g. CBT-LAB-01"
                    className="w-full rounded-2xl bg-slate-950 border border-slate-700 px-4 py-4 text-base text-white focus:border-blue-500 outline-none"
                  />
                </div>

                {pairError && (
                  <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
                    {pairError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={pairLoading}
                  onClick={generateCode}
                  className="w-full min-h-[58px] rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] disabled:opacity-60 font-bold text-base text-white shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  {pairLoading ? (
                    <RefreshCw className="w-5 h-5 animate-spin" />
                  ) : (
                    <KeyRound className="w-5 h-5" />
                  )}
                  Generate Unique Pairing Code
                </button>

                <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4 flex gap-3 text-xs text-slate-400">
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <p>
                    No Windows PC can be scanned, cleaned, or restarted remotely until the owner physically enters this code into the Windows PC Doctor app.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="rounded-3xl bg-slate-950 border-2 border-blue-500/40 p-6 text-center">
                  <p className="text-xs uppercase tracking-widest text-slate-400 font-semibold">
                    Enter This Code on Your Windows PC
                  </p>
                  <div className="mt-3 text-4xl sm:text-5xl font-black tracking-[0.18em] font-mono text-cyan-300 select-all">
                    {pairCode}
                  </div>
                  <p className="mt-3 text-xs font-medium text-amber-400">
                    {pairSecondsLeft > 0
                      ? `Expires in ${pairMins}:${pairSecs} • Single-use`
                      : 'Code expired — generate a new one'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={copyCode}
                    className="min-h-[54px] rounded-2xl bg-slate-800 hover:bg-slate-700 text-sm font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {copiedCode ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    {copiedCode ? 'Copied!' : 'Copy Code'}
                  </button>
                  <button
                    type="button"
                    onClick={generateCode}
                    className="min-h-[54px] rounded-2xl bg-slate-800 hover:bg-slate-700 text-sm font-bold text-slate-200 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    New Code
                  </button>
                </div>

                <ol className="space-y-2 text-xs text-slate-300 bg-slate-950/60 border border-slate-800 rounded-2xl p-4">
                  <li>
                    1. Download &amp; double-click{' '}
                    <a
                      href="/api/pc-doctor/download"
                      className="text-cyan-300 font-bold underline hover:text-white"
                    >
                      Sovira-PC-Doctor-Setup.exe
                    </a>{' '}
                    on the Windows PC (1-click install, auto-starts on boot).
                  </li>
                  <li>
                    2. Enter{' '}
                    <span className="font-mono text-cyan-300 font-bold">{pairCode}</span> and click{' '}
                    <strong>Connect PC</strong>.
                  </li>
                  <li>3. Tap Done below — your PC will appear live in seconds.</li>
                </ol>

                <button
                  type="button"
                  onClick={() => {
                    loadPcs(false)
                    setShowAddModal(false)
                  }}
                  className="w-full min-h-[56px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 font-bold text-base text-white cursor-pointer"
                >
                  Done — Check My PCs
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* REMOTE THEFT LOCK & ALARM CONFIRMATION MODAL */}
      {confirmTheftLock && selectedPc && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#0F172A] border border-amber-500/40 p-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-extrabold text-white">Lock &amp; Sound Alarm on {selectedPc.name}?</h3>
            <p className="text-sm text-slate-300">
              This will immediately lock the Windows screen, sound a loud theft-deterrent alarm, and update the live GPS/IP map location. Use only on your own authorized PC.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmTheftLock(false)}
                className="min-h-[52px] rounded-2xl bg-slate-800 text-sm font-bold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => sendCommand(selectedPc.id, 'scan', { mode: 'lock_and_alarm' })}
                className="min-h-[52px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-sm font-bold text-slate-950 cursor-pointer"
              >
                Lock &amp; Alarm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESTART CONFIRMATION MODAL */}
      {confirmRestart && selectedPc && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#0F172A] border border-rose-500/40 p-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center">
              <Power className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-extrabold text-white">Restart {selectedPc.name}?</h3>
            <p className="text-sm text-slate-300">
              Windows will show a 15-second notice and then restart. Make sure nobody is taking an exam or has unsaved work.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRestart(false)}
                className="min-h-[52px] rounded-2xl bg-slate-800 text-sm font-bold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => sendCommand(selectedPc.id, 'restart')}
                className="min-h-[52px] rounded-2xl bg-rose-600 hover:bg-rose-500 text-sm font-bold text-white cursor-pointer"
              >
                Yes, Restart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DISCONNECT CONFIRMATION MODAL */}
      {confirmRemove && selectedPc && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#0F172A] border border-slate-700 p-6 space-y-4">
            <h3 className="text-xl font-extrabold text-white">Disconnect {selectedPc.name}?</h3>
            <p className="text-sm text-slate-300">
              This removes the PC from your dashboard and revokes its remote control token. You can pair it again anytime with a new code.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRemove(false)}
                className="min-h-[52px] rounded-2xl bg-slate-800 text-sm font-bold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => removePc(selectedPc.id)}
                className="min-h-[52px] rounded-2xl bg-rose-600 text-sm font-bold text-white cursor-pointer"
              >
                Disconnect
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
