'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import {
  ShieldCheck,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  Copy,
  Check,
  RotateCcw,
  Ban,
  ArrowLeft,
  Laptop,
  Wallet,
  Users,
  CheckCircle2,
} from 'lucide-react'

interface LicenseRow {
  id: string
  code: string
  status: 'unused' | 'used' | 'revoked'
  buyer_name: string | null
  buyer_email: string | null
  buyer_phone: string | null
  school_name: string | null
  payment_method: string
  payment_reference: string | null
  amount_ngn: number
  hardware_dna_hash: string | null
  hardware_dna_preview: {
    hostname?: string
    hardwareUuid?: string
    diskSerial?: string
    osVersion?: string
  } | null
  activated_at: string | null
  last_verified_at: string | null
  notes: string | null
  created_at: string
}

interface TrialRow {
  id: string
  hardware_dna_hash: string
  hostname: string | null
  os_version: string | null
  trial_started_at: string
  trial_expires_at: string
  last_seen_at: string
  converted_license_code: string | null
}

interface AdminStats {
  totalCodes: number
  activeActivations: number
  unusedCodes: number
  revokedCodes: number
  paidRevenueNgn: number
  totalTrials: number
  activeTrials: number
}

export default function AdminLicensesClient() {
  const [supabase] = useState(() => createClient())
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [stats, setStats] = useState<AdminStats | null>(null)
  const [licenses, setLicenses] = useState<LicenseRow[]>([])
  const [trials, setTrials] = useState<TrialRow[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'unused' | 'used' | 'revoked'>('all')
  const [activeTab, setActiveTab] = useState<'licenses' | 'trials'>('licenses')

  // Generate form
  const [genQty, setGenQty] = useState(1)
  const [buyerName, setBuyerName] = useState('')
  const [buyerEmail, setBuyerEmail] = useState('')
  const [buyerPhone, setBuyerPhone] = useState('')
  const [schoolName, setSchoolName] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<'bank_transfer' | 'school_pack' | 'admin_manual'>('bank_transfer')
  const [notes, setNotes] = useState('')
  const [generating, setGenerating] = useState(false)
  const [generatedCodes, setGeneratedCodes] = useState<string[]>([])
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const fetchAdminData = useCallback(
    async (q = search, status = statusFilter) => {
      setLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams()
        if (q.trim()) params.set('q', q.trim())
        if (status !== 'all') params.set('status', status)
        const res = await fetch(`/api/pc-doctor/admin/licenses?${params.toString()}`)
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(data.error || `Error ${res.status}`)
        }
        setStats(data.stats)
        setLicenses(data.licenses || [])
        setTrials(data.trials || [])
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load admin data')
      } finally {
        setLoading(false)
      }
    },
    [search, statusFilter]
  )

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) {
        setSignedInEmail(data.user.email)
        fetchAdminData('', 'all')
      } else {
        setLoading(false)
      }
    })
  }, [supabase, fetchAdminData])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const { data, error: signErr } = await supabase.auth.signInWithPassword({
      email: authEmail,
      password: authPassword,
    })
    if (signErr) {
      setError(signErr.message)
      return
    }
    setSignedInEmail(data.user?.email || null)
    fetchAdminData('', 'all')
  }

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault()
    setGenerating(true)
    setError(null)
    try {
      const res = await fetch('/api/pc-doctor/admin/licenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quantity: genQty,
          buyerName,
          buyerEmail,
          buyerPhone,
          schoolName,
          paymentMethod,
          amountNgn: 4000,
          notes,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not generate codes')
      setGeneratedCodes(data.codes || [])
      setBuyerName('')
      setBuyerEmail('')
      setBuyerPhone('')
      setSchoolName('')
      setNotes('')
      await fetchAdminData(search, statusFilter)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed')
    } finally {
      setGenerating(false)
    }
  }

  const handleAction = async (id: string, action: 'revoke' | 'unrevoke' | 'reset_transfer') => {
    const label =
      action === 'reset_transfer'
        ? 'Reset Hardware DNA lock so buyer can move this licence to another PC?'
        : action === 'revoke'
        ? 'Revoke this licence code immediately?'
        : 'Restore this code to unused?'
    if (!window.confirm(label)) return

    try {
      const res = await fetch('/api/pc-doctor/admin/licenses', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Action failed')
      await fetchAdminData(search, statusFilter)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed')
    }
  }

  const copyText = async (text: string, keyId: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(keyId)
      setTimeout(() => setCopiedKey(null), 1600)
    } catch {
      // ignore
    }
  }

  if (!signedInEmail) {
    return (
      <div className="min-h-screen bg-[#070B14] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-[#0F172A] border border-slate-800 p-7 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-600 flex items-center justify-center text-white">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white">Creator Licence Admin</h1>
              <p className="text-xs text-slate-400">Restricted to Sovira PC Doctor creator</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="email"
              required
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              placeholder="Creator email"
              className="w-full rounded-2xl bg-slate-950 border border-slate-700 px-4 py-3.5 text-sm text-white outline-none focus:border-blue-500"
            />
            <input
              type="password"
              required
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              placeholder="Password"
              className="w-full rounded-2xl bg-slate-950 border border-slate-700 px-4 py-3.5 text-sm text-white outline-none focus:border-blue-500"
            />
            {error && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-3 text-xs text-rose-300">
                {error}
              </div>
            )}
            <button
              type="submit"
              className="w-full rounded-2xl bg-blue-600 hover:bg-blue-500 py-3.5 text-sm font-extrabold text-white cursor-pointer"
            >
              Sign In to Creator Admin
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 px-4 py-6 sm:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/pc-doctor-app"
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-2xl font-black text-white">Sovira PC Doctor — Licence Admin</h1>
              <p className="text-xs text-slate-400">
                Signed in as {signedInEmail} • One-time ₦4,000 / PC hardware-locked keys
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchAdminData(search, statusFilter)}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 border border-slate-700 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-500/35 p-4 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Revenue & Activation KPIs */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5">
              <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold">
                <Wallet className="w-4 h-4 text-emerald-400" /> Total Revenue
              </div>
              <div className="mt-2 text-2xl font-black text-emerald-400">
                ₦{stats.paidRevenueNgn.toLocaleString('en-NG')}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">{stats.totalCodes} codes issued</div>
            </div>

            <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5">
              <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold">
                <Laptop className="w-4 h-4 text-blue-400" /> Activated PCs
              </div>
              <div className="mt-2 text-2xl font-black text-white">{stats.activeActivations}</div>
              <div className="text-[11px] text-slate-500 mt-1">
                {stats.unusedCodes} unused • {stats.revokedCodes} revoked
              </div>
            </div>

            <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5">
              <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold">
                <Users className="w-4 h-4 text-cyan-400" /> Active 14-Day Trials
              </div>
              <div className="mt-2 text-2xl font-black text-cyan-300">{stats.activeTrials}</div>
              <div className="text-[11px] text-slate-500 mt-1">{stats.totalTrials} total trial PCs</div>
            </div>

            <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5">
              <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold">
                <KeyRound className="w-4 h-4 text-amber-400" /> Bank Transfer Acct
              </div>
              <div className="mt-2 text-xl font-black font-mono text-white">0138909032</div>
              <div className="text-[11px] text-slate-400 mt-1">WhatsApp: +234 816 233 7303</div>
            </div>
          </div>
        )}

        {/* Generate Single / Bulk School Codes */}
        <div className="rounded-3xl bg-[#0F172A] border border-slate-800 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-blue-400" /> Generate Single or Bulk Activation Codes
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Issue 1 code after verifying a ₦4,000 transfer to 0138909032, or generate bulk codes for school packs (₦4,000 × PCs).
              </p>
            </div>
            <span className="text-sm font-black text-emerald-400">
              Total: ₦{(genQty * 4000).toLocaleString('en-NG')}
            </span>
          </div>

          <form onSubmit={handleGenerate} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">
                Number of PCs / Codes
              </label>
              <input
                type="number"
                min={1}
                max={200}
                value={genQty}
                onChange={(e) => setGenQty(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Buyer Name</label>
              <input
                type="text"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="e.g. Mr. Chinedu / SpringDrill School"
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Buyer Email</label>
              <input
                type="email"
                value={buyerEmail}
                onChange={(e) => setBuyerEmail(e.target.value)}
                placeholder="buyer@email.com"
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">
                Buyer WhatsApp / Phone
              </label>
              <input
                type="text"
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                placeholder="0803..."
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">
                School / Organization (Optional)
              </label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="e.g. Dorvas Model School"
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as 'bank_transfer' | 'school_pack' | 'admin_manual')
                }
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
              >
                <option value="bank_transfer">Bank Transfer (0138909032)</option>
                <option value="school_pack">School Bulk Pack</option>
                <option value="admin_manual">Creator Manual / Promo</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-400 mb-1">Notes / Receipt Ref</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Paid via GTBank transfer, WhatsApp receipt verified"
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={generating}
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 py-2.5 px-4 text-sm font-extrabold text-white cursor-pointer"
              >
                {generating ? 'Generating...' : `Generate ${genQty} Activation Code${genQty > 1 ? 's' : ''}`}
              </button>
            </div>
          </form>

          {generatedCodes.length > 0 && (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Generated {generatedCodes.length} Code{generatedCodes.length > 1 ? 's' : ''} — Send to Buyer on WhatsApp:
                </span>
                <button
                  type="button"
                  onClick={() => copyText(generatedCodes.join('\n'), 'all-new')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  {copiedKey === 'all-new' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'all-new' ? 'Copied All!' : 'Copy All Codes'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {generatedCodes.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => copyText(c, c)}
                    className="font-mono text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-950 border border-emerald-500/30 text-cyan-300 hover:border-cyan-400 cursor-pointer"
                  >
                    {c} {copiedKey === c ? '✓' : ''}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Search & Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('licenses')}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                activeTab === 'licenses'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-900 text-slate-400 border border-slate-800'
              }`}
            >
              Licences ({licenses.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('trials')}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                activeTab === 'trials'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-900 text-slate-400 border border-slate-800'
              }`}
            >
              Trial PCs ({trials.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchAdminData(search, statusFilter)}
                placeholder="Search code, email, phone, PC..."
                className="rounded-xl bg-[#0F172A] border border-slate-700 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-blue-500 w-60"
              />
            </div>

            {activeTab === 'licenses' && (
              <select
                value={statusFilter}
                onChange={(e) => {
                  const next = e.target.value as 'all' | 'unused' | 'used' | 'revoked'
                  setStatusFilter(next)
                  fetchAdminData(search, next)
                }}
                className="rounded-xl bg-[#0F172A] border border-slate-700 px-3 py-2 text-xs text-white"
              >
                <option value="all">All Statuses</option>
                <option value="unused">Unused</option>
                <option value="used">Used (Active)</option>
                <option value="revoked">Revoked</option>
              </select>
            )}

            <button
              type="button"
              onClick={() => fetchAdminData(search, statusFilter)}
              className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              Search
            </button>
          </div>
        </div>

        {/* Licenses Table */}
        {activeTab === 'licenses' ? (
          <div className="rounded-3xl bg-[#0F172A] border border-slate-800 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="p-4">Activation Code</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Buyer / School</th>
                  <th className="p-4">Payment</th>
                  <th className="p-4">Locked PC (Hardware DNA)</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {licenses.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500">
                      No licence codes found yet. Generate your first code above!
                    </td>
                  </tr>
                ) : (
                  licenses.map((lic) => (
                    <tr key={lic.id} className="hover:bg-slate-900/60">
                      <td className="p-4 font-mono font-bold text-cyan-300 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => copyText(lic.code, lic.id)}
                          className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
                        >
                          {lic.code}
                          {copiedKey === lic.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-slate-500" />
                          )}
                        </button>
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                            lic.status === 'used'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : lic.status === 'revoked'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-blue-500/15 text-blue-300'
                          }`}
                        >
                          {lic.status}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-white">
                          {lic.buyer_name || lic.school_name || 'Unassigned'}
                        </div>
                        <div className="text-slate-400">
                          {[lic.buyer_email, lic.buyer_phone].filter(Boolean).join(' • ') || '--'}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-emerald-300">
                          ₦{Number(lic.amount_ngn || 4000).toLocaleString()}
                        </div>
                        <div className="text-slate-400 capitalize">
                          {lic.payment_method.replace('_', ' ')}
                        </div>
                      </td>
                      <td className="p-4">
                        {lic.hardware_dna_hash ? (
                          <div>
                            <div className="font-bold text-white">
                              {lic.hardware_dna_preview?.hostname || 'Activated PC'}
                            </div>
                            <div className="font-mono text-[10px] text-slate-400 truncate max-w-[200px]">
                              {lic.hardware_dna_preview?.hardwareUuid || lic.hardware_dna_hash.slice(0, 16)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-500">Not bound yet</span>
                        )}
                      </td>
                      <td className="p-4 text-right whitespace-nowrap space-x-2">
                        {lic.status === 'used' && (
                          <button
                            type="button"
                            onClick={() => handleAction(lic.id, 'reset_transfer')}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Reset Transfer
                          </button>
                        )}
                        {lic.status !== 'revoked' ? (
                          <button
                            type="button"
                            onClick={() => handleAction(lic.id, 'revoke')}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" /> Revoke
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAction(lic.id, 'unrevoke')}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 cursor-pointer"
                          >
                            Restore
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-3xl bg-[#0F172A] border border-slate-800 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="p-4">PC Hostname</th>
                  <th className="p-4">Hardware DNA Hash</th>
                  <th className="p-4">Trial Started</th>
                  <th className="p-4">Expires</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {trials.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-500">
                      No trial PCs recorded yet.
                    </td>
                  </tr>
                ) : (
                  trials.map((t) => {
                    const expired = new Date(t.trial_expires_at).getTime() <= Date.now()
                    return (
                      <tr key={t.id}>
                        <td className="p-4 font-bold text-white">{t.hostname || 'Windows PC'}</td>
                        <td className="p-4 font-mono text-slate-400">{t.hardware_dna_hash.slice(0, 18)}…</td>
                        <td className="p-4 text-slate-300">
                          {new Date(t.trial_started_at).toLocaleDateString()}
                        </td>
                        <td className="p-4 text-slate-300">
                          {new Date(t.trial_expires_at).toLocaleDateString()}
                        </td>
                        <td className="p-4">
                          {t.converted_license_code ? (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 font-bold">
                              Paid ({t.converted_license_code})
                            </span>
                          ) : expired ? (
                            <span className="px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 font-bold">
                              Expired
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-300 font-bold">
                              Active Trial
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
