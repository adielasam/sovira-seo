'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Navbar } from '@/components/marketing/Navbar'
import { Footer } from '@/components/marketing/Footer'
import {
  ShieldCheck,
  Smartphone,
  Activity,
  Trash2,
  Power,
  Cpu,
  HardDrive,
  MemoryStick,
  Zap,
  Lock,
  Check,
  Building2,
  User,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  MessageCircle,
  Sparkles,
  X,
  Download,
  Wifi,
  MapPin,
  BatteryCharging,
  KeyRound,
  Copy,
} from 'lucide-react'

const DASHBOARD_APP_URL =
  process.env.NEXT_PUBLIC_PC_DOCTOR_APP_URL || '/pc-doctor-app'
const WHATSAPP_NUMBER = '2348162337303'
const BANK_ACCOUNT = '0138909032'
const PRICE_PER_PC = 4000

const features = [
  {
    icon: Zap,
    title: 'One-Tap Boost, CPU Guard & Browser Saver',
    description:
      'Alerts you when CPU or RAM stays above 85% for 2 minutes, spots memory hogs like Chrome (4GB+), and safely closes or restarts heavy non-system tabs with clear Before → After % gains.',
    badge: 'Speed Boost',
    accent: 'from-blue-500/20 to-cyan-500/10 border-blue-500/30 text-blue-400',
  },
  {
    icon: Trash2,
    title: 'Deep Junk, Duplicate Cleaner & Pre-Exam Lab Mode',
    description:
      'Recovers 10–30GB+ of hidden caches, temp files, and duplicate copies with your permission, plus Scheduled Auto-Clean and 1-tap Pre-Exam Lab Mode for school CBT halls.',
    badge: 'Storage Doctor',
    accent: 'from-emerald-500/20 to-green-500/10 border-emerald-500/30 text-emerald-400',
  },
  {
    icon: ShieldCheck,
    title: 'Deleted File Recovery, Deep Undelete & PC DNA Vault',
    description:
      '1-click Recycle Bin restore, Microsoft winfr NTFS Deep Undelete, Pre-Format Emergency Backup (Documents/Desktop), and Hardware DNA App & Licence Vault for post-format restore.',
    badge: 'Recovery Vault',
    accent: 'from-amber-500/20 to-orange-500/10 border-amber-500/30 text-amber-400',
  },
  {
    icon: MapPin,
    title: 'Find My PC GPS Tracker + Remote Theft Lock & Alarm',
    description:
      'Track your PC live on Google Maps from your iPhone, trigger Remote Theft Lock & Loud Alarm if a laptop goes missing, and monitor SMART disk health & Windows Defender.',
    badge: 'Anti-Theft',
    accent: 'from-rose-500/20 to-pink-500/10 border-rose-500/30 text-rose-400',
  },
  {
    icon: Wifi,
    title: 'Offline Phone ↔ PC Wi-Fi File Transfer + Battery Health',
    description:
      'Scan a QR code to send videos & documents between iPhone/Android and Windows over Wi-Fi 20× faster than Bluetooth — plus laptop Heat & Battery Wear % reports and 1-Click winget Updater.',
    badge: 'v1.4.0 New',
    accent: 'from-indigo-500/20 to-purple-500/10 border-indigo-500/30 text-indigo-400',
  },
]

function formatNaira(amount: number) {
  return '₦' + amount.toLocaleString('en-NG')
}

export default function PcDoctorLanding() {
  const [schoolPcCount, setSchoolPcCount] = useState(10)
  const [demoAction, setDemoAction] = useState<string | null>(null)
  const [demoScore, setDemoScore] = useState(74)
  const [demoTempMb, setDemoTempMb] = useState(1840)

  // Paystack / Buy One-Time Licence Modal
  const [buyModalOpen, setBuyModalOpen] = useState(false)
  const [buyQty, setBuyQty] = useState(1)
  const [buyerName, setBuyerName] = useState('')
  const [buyerEmail, setBuyerEmail] = useState('')
  const [buyerPhone, setBuyerPhone] = useState('')
  const [schoolName, setSchoolName] = useState('')
  const [payLoading, setPayLoading] = useState(false)
  const [payError, setPayError] = useState<string | null>(null)
  const [issuedCodes, setIssuedCodes] = useState<string[]>([])
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const runInteractiveDemo = (action: 'scan' | 'clean' | 'restart') => {
    setDemoAction(action)
    setTimeout(() => {
      if (action === 'clean') {
        setDemoTempMb(14)
        setDemoScore(94)
      } else if (action === 'scan') {
        setDemoScore((prev) => (prev < 88 ? 88 : prev))
      }
      setDemoAction(null)
    }, 900)
  }

  const openBuyModal = (qty: number) => {
    setBuyQty(qty)
    setPayError(null)
    setIssuedCodes([])
    setBuyModalOpen(true)
  }

  const manualWhatsappUrl = (qty: number) =>
    `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
      `Hello Sovira Team, I just transferred ${formatNaira(
        qty * PRICE_PER_PC
      )} to account ${BANK_ACCOUNT} for ${qty} Sovira PC Doctor Lifetime licence key(s). Here is my receipt:`
    )}`

  const schoolWhatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Hello Sovira Team, I want a School Pack of ${schoolPcCount} Sovira PC Doctor Lifetime licences (${formatNaira(
      schoolPcCount * PRICE_PER_PC
    )} one-time). Please assist.`
  )}`

  const handlePaystackCheckout = async (e: React.FormEvent) => {
    e.preventDefault()
    setPayError(null)

    const publicKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY
    if (!publicKey) {
      setPayError(
        `Online card checkout is initializing. Please transfer ${formatNaira(
          buyQty * PRICE_PER_PC
        )} to ${BANK_ACCOUNT} and send your receipt on WhatsApp for instant activation code delivery.`
      )
      return
    }

    setPayLoading(true)
    try {
      const PaystackPop = (await import('@paystack/inline-js')).default
      const paystack = new PaystackPop()
      const reference = `SOV_PCDOC_${Date.now()}_${Math.floor(Math.random() * 10000)}`

      paystack.newTransaction({
        key: publicKey,
        email: buyerEmail,
        amount: buyQty * PRICE_PER_PC * 100,
        currency: 'NGN',
        reference,
        onSuccess: async (tx: { reference?: string }) => {
          try {
            const verifyRes = await fetch('/api/pc-doctor/checkout/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                reference: tx.reference || reference,
                quantity: buyQty,
                buyerName,
                buyerEmail,
                buyerPhone,
                schoolName,
              }),
            })
            const data = await verifyRes.json().catch(() => ({}))
            if (!verifyRes.ok) {
              throw new Error(data.error || 'Could not verify payment')
            }
            setIssuedCodes(data.codes || [])
          } catch (err) {
            setPayError(
              err instanceof Error
                ? err.message
                : 'Payment succeeded — send your reference to WhatsApp +234 816 233 7303 for your key.'
            )
          } finally {
            setPayLoading(false)
          }
        },
        onCancel: () => {
          setPayLoading(false)
        },
      })
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Unable to open Paystack checkout')
      setPayLoading(false)
    }
  }

  const copyCode = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedCode(text)
      setTimeout(() => setCopiedCode(null), 1600)
    } catch {
      // ignore
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#060B18] text-slate-100 selection:bg-blue-600 selection:text-white">
      <Navbar />

      <main className="flex-1 pt-24">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden py-16 sm:py-24 px-4 sm:px-6 lg:px-8">
          <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] h-[480px] rounded-full bg-blue-600/20 blur-[130px]" />
          <div className="pointer-events-none absolute top-48 right-0 w-[420px] h-[420px] rounded-full bg-cyan-500/10 blur-[120px]" />

          <div className="max-w-7xl mx-auto relative z-10">
            <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              <div className="lg:col-span-6 space-y-7">
                <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs sm:text-sm font-semibold">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Sovira PC Doctor v1.4.1 • 100% Free Early Access</span>
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
                  Clean, Speed Up &amp; Track Your Windows PC —{' '}
                  <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-emerald-400 bg-clip-text text-transparent">
                    100% Free Right Now.
                  </span>
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                  Free 10GB–30GB of hidden junk &amp; duplicates, stop Chrome RAM bloat, recover deleted files, transfer files offline over Wi-Fi (no internet needed), and control or lock your PC from your iPhone.{' '}
                  <strong className="text-white">Free Early Access — automatic updates included.</strong>
                </p>

                <div className="flex flex-col sm:flex-row gap-3.5 pt-1">
                  <a
                    href="/api/pc-doctor/download"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] px-7 py-4 text-base font-bold text-white shadow-lg shadow-blue-600/30 transition-all"
                  >
                    <Download className="w-5 h-5" />
                    Download Free for Windows (.exe)
                  </a>

                  <a
                    href={DASHBOARD_APP_URL}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 px-6 py-4 text-base font-bold text-emerald-300 transition-all"
                  >
                    <Smartphone className="w-5 h-5" />
                    Open iPhone Dashboard
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-400 pt-2">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    100% Free — no card or activation code needed today
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Offline local Wi-Fi transfer (zero data)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Auto-updates to newest versions
                  </span>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
                  <a
                    href={DASHBOARD_APP_URL}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-400 hover:text-cyan-300 transition-colors"
                  >
                    Open iPhone Remote Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href={schoolWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp Support (+234 816 233 7303)
                  </a>
                </div>
              </div>

              {/* Right Interactive Preview */}
              <div className="lg:col-span-6">
                <div className="relative mx-auto max-w-xl">
                  <div className="rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl p-5 sm:p-6 backdrop-blur-xl">
                    <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="text-sm font-bold text-white">LAB-PC-04 • Windows 11 Pro</span>
                      </div>
                      <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Lifetime Pro • v1.4.0
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 py-5 items-center">
                      <div className="sm:col-span-5 flex flex-col items-center justify-center bg-slate-950/70 rounded-2xl p-4 border border-slate-800/80">
                        <div className="relative w-28 h-28 flex items-center justify-center">
                          <svg className="w-28 h-28 -rotate-90" viewBox="0 0 120 120">
                            <circle cx="60" cy="60" r="50" fill="none" stroke="#1e293b" strokeWidth="10" />
                            <circle
                              cx="60"
                              cy="60"
                              r="50"
                              fill="none"
                              stroke={demoScore >= 80 ? '#10b981' : '#f59e0b'}
                              strokeWidth="10"
                              strokeLinecap="round"
                              strokeDasharray={`${(demoScore / 100) * 314} 314`}
                              className="transition-all duration-700"
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-3xl font-black text-white">{demoScore}</span>
                            <span className="text-[11px] uppercase tracking-wider text-slate-400">
                              Health
                            </span>
                          </div>
                        </div>
                        <span className="mt-2 text-xs font-semibold text-emerald-400">
                          {demoScore >= 80 ? '80–100 Normal' : '55–79 Fair'}
                        </span>
                      </div>

                      <div className="sm:col-span-7 grid grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
                          <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                            <Cpu className="w-3.5 h-3.5 text-blue-400" /> CPU Guard
                          </div>
                          <div className="text-lg font-bold text-white">21%</div>
                        </div>
                        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
                          <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                            <MemoryStick className="w-3.5 h-3.5 text-cyan-400" /> RAM Used
                          </div>
                          <div className="text-lg font-bold text-white">48%</div>
                        </div>
                        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
                          <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                            <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" /> Battery
                          </div>
                          <div className="text-lg font-bold text-white">92% OK</div>
                        </div>
                        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
                          <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                            <Trash2 className="w-3.5 h-3.5 text-amber-400" /> Cleanable
                          </div>
                          <div className="text-lg font-bold text-white transition-all">
                            {demoTempMb} MB
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-800">
                      <p className="text-xs text-slate-400 mb-3 flex items-center justify-between">
                        <span>Try the iPhone remote buttons live:</span>
                        {demoAction && (
                          <span className="text-cyan-400 font-semibold animate-pulse">
                            Running {demoAction}...
                          </span>
                        )}
                      </p>
                      <div className="grid grid-cols-3 gap-2.5">
                        <button
                          type="button"
                          onClick={() => runInteractiveDemo('scan')}
                          className="flex flex-col sm:flex-row items-center justify-center gap-1.5 rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-95 py-3.5 px-3 text-xs sm:text-sm font-bold text-white transition-all cursor-pointer"
                        >
                          <RefreshCw
                            className={`w-4 h-4 ${demoAction === 'scan' ? 'animate-spin' : ''}`}
                          />
                          Scan Now
                        </button>
                        <button
                          type="button"
                          onClick={() => runInteractiveDemo('clean')}
                          className="flex flex-col sm:flex-row items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 py-3.5 px-3 text-xs sm:text-sm font-bold text-white transition-all cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                          Clean Junk
                        </button>
                        <button
                          type="button"
                          onClick={() => runInteractiveDemo('restart')}
                          className="flex flex-col sm:flex-row items-center justify-center gap-1.5 rounded-2xl bg-rose-600/90 hover:bg-rose-500 active:scale-95 py-3.5 px-3 text-xs sm:text-sm font-bold text-white transition-all cursor-pointer"
                        >
                          <Power className="w-4 h-4" />
                          Lock / Reboot
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURES SECTION */}
        <section id="features" className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-slate-800/80">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-3xl mx-auto mb-14">
              <span className="text-xs font-bold uppercase tracking-widest text-blue-400">
                12 Premium Tools Included
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white mt-2">
                Everything a Windows PC &amp; School CBT Lab needs — in one lightweight app
              </h2>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {features.map((feature) => {
                const Icon = feature.icon
                return (
                  <div
                    key={feature.title}
                    className="rounded-3xl bg-slate-900/70 border border-slate-800 hover:border-blue-500/40 p-7 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-5">
                        <div
                          className={`w-12 h-12 rounded-2xl bg-gradient-to-br border flex items-center justify-center ${feature.accent}`}
                        >
                          <Icon className="w-6 h-6" />
                        </div>
                        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-800 text-slate-300">
                          {feature.badge}
                        </span>
                      </div>
                      <h3 className="text-xl font-bold text-white mb-3">{feature.title}</h3>
                      <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                        {feature.description}
                      </p>
                    </div>
                  </div>
                )
              })}

              <div className="rounded-3xl bg-gradient-to-br from-blue-950/70 to-slate-900 border border-blue-500/30 p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300">
                      <Lock className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-blue-500/20 text-blue-200">
                      Hardware DNA Locked
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-white mb-3">
                    Format-Safe Lifetime Licence
                  </h3>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                    Every ₦4,000 activation code locks securely to 1 PC’s Hardware DNA. Even if you format Windows, reinstall Sovira PC Doctor and your licence restores automatically for free.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openBuyModal(1)}
                  className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-cyan-300 hover:text-white transition-colors cursor-pointer"
                >
                  Get Your Lifetime Key <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ONE-TIME PRICING SECTION (₦4,000 / PC) */}
        <section id="pricing" className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-slate-950/70 border-y border-slate-800/80">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-3xl mx-auto mb-12">
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                Free Launch Access
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white mt-2">
                Free to Download &amp; Use — All 12 Tools Unlocked
              </h2>
              <p className="text-slate-400 mt-3 text-base sm:text-lg">
                Download Sovira PC Doctor free today during our Early Access rollout. You’ll automatically receive newer versions as we ship more tools.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {/* 14-Day Trial */}
              <div className="rounded-3xl p-7 bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-cyan-400 mb-4">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h3 className="text-xl font-extrabold text-white">14-Day Free Trial</h3>
                  <p className="text-xs font-medium text-cyan-400 mt-0.5">Test every tool risk-free</p>
                  <div className="mt-5 mb-4 flex items-baseline gap-1.5">
                    <span className="text-4xl font-black text-white">₦0</span>
                    <span className="text-xs text-slate-400">for 14 days</span>
                  </div>
                  <ul className="space-y-3 text-sm text-slate-300 mb-8">
                    {[
                      'Full PC Health, CPU Guard & Browser Saver',
                      'Deep Junk, Duplicate Cleaner & RAM Boost',
                      'Deleted File Recovery & Wi-Fi Transfer',
                      'No credit card required to test',
                    ].map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a
                  href="/api/pc-doctor/download"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 px-4 text-sm font-bold bg-slate-800 hover:bg-slate-700 text-white"
                >
                  <Download className="w-4 h-4" />
                  Download Free Trial (.exe)
                </a>
              </div>

              {/* Individual Lifetime */}
              <div className="rounded-3xl p-7 bg-gradient-to-b from-blue-950/90 to-slate-900 border border-blue-500 shadow-2xl shadow-blue-600/20 ring-1 ring-blue-400/40 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-blue-600/30 flex items-center justify-center text-blue-300">
                      <User className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-600 text-white">
                      Most Popular
                    </span>
                  </div>
                  <h3 className="text-xl font-extrabold text-white">Lifetime Personal (1 PC)</h3>
                  <p className="text-xs font-medium text-cyan-300 mt-0.5">One-time payment • Forever</p>
                  <div className="mt-5 mb-4 flex items-baseline gap-1.5">
                    <span className="text-4xl font-black text-white">₦4,000</span>
                    <span className="text-xs text-slate-300">one-time</span>
                  </div>
                  <ul className="space-y-3 text-sm text-slate-200 mb-8">
                    {[
                      '1 Hardware-Locked Activation Code (1 PC)',
                      'All 12 v1.4.0 Premium Tools Unlocked Forever',
                      'iPhone Remote Control, Theft Lock & Find My PC',
                      'Format-safe Hardware DNA free restoration',
                      'Automatic updates + 14-day offline grace',
                    ].map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => openBuyModal(1)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 px-4 text-sm font-extrabold bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  Buy Lifetime Key — ₦4,000
                </button>
              </div>

              {/* School Bulk Pack */}
              <div className="rounded-3xl p-7 bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center text-indigo-300 mb-4">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <h3 className="text-xl font-extrabold text-white">School / CBT Lab Bulk Pack</h3>
                  <p className="text-xs font-medium text-indigo-300 mt-0.5">₦4,000 × Number of Lab PCs</p>

                  <div className="mt-4">
                    <label className="block text-xs text-slate-400 font-semibold mb-1.5">
                      Number of School PCs: <strong className="text-white">{schoolPcCount} PCs</strong>
                    </label>
                    <input
                      type="range"
                      min={2}
                      max={100}
                      value={schoolPcCount}
                      onChange={(e) => setSchoolPcCount(Number(e.target.value))}
                      className="w-full accent-blue-500"
                    />
                  </div>

                  <div className="mt-3 mb-4 flex items-baseline gap-1.5">
                    <span className="text-3xl font-black text-white">
                      {formatNaira(schoolPcCount * PRICE_PER_PC)}
                    </span>
                    <span className="text-xs text-slate-400">one-time ({schoolPcCount} keys)</span>
                  </div>

                  <ul className="space-y-3 text-sm text-slate-300 mb-8">
                    {[
                      `${schoolPcCount} unique PC activation codes`,
                      'Pre-Exam Lab Mode + Scheduled Auto-Clean',
                      'Manage all lab PCs from one iPhone',
                      'Priority WhatsApp onboarding for ICT staff',
                    ].map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => openBuyModal(schoolPcCount)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 px-4 text-sm font-bold bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
                  >
                    Buy {schoolPcCount} Keys Now
                  </button>
                  <a
                    href={schoolWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl py-2.5 px-4 text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Order via WhatsApp Bank Transfer
                  </a>
                </div>
              </div>
            </div>

            {/* Manual Bank Transfer Card */}
            <div className="mt-10 rounded-3xl bg-slate-900 border border-slate-800 p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="space-y-2 text-center md:text-left">
                <span className="text-xs font-bold uppercase tracking-widest text-amber-400">
                  Prefer Direct Bank Transfer?
                </span>
                <h3 className="text-xl font-extrabold text-white">
                  Transfer ₦4,000 per PC to Account <span className="font-mono text-cyan-300">{BANK_ACCOUNT}</span>
                </h3>
                <p className="text-sm text-slate-400">
                  Send your payment receipt on WhatsApp to <strong className="text-white">+234 816 233 7303</strong> and receive your unique hardware-locked activation code within minutes.
                </p>
              </div>
              <a
                href={manualWhatsappUrl(1)}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center gap-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm px-6 py-4"
              >
                <MessageCircle className="w-5 h-5" />
                Send Receipt on WhatsApp
              </a>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      {/* BUY ONE-TIME LICENCE MODAL (PAYSTACK + MANUAL TRANSFER) */}
      {buyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-6 sm:p-7 shadow-2xl relative max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setBuyModalOpen(false)}
              aria-label="Close"
              className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {issuedCodes.length === 0 ? (
              <div className="space-y-5">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-bold mb-2">
                    <KeyRound className="w-3.5 h-3.5" />
                    One-Time Lifetime Licence
                  </span>
                  <h3 className="text-2xl font-extrabold text-white">
                    {buyQty} PC Licence{buyQty > 1 ? 's' : ''} — {formatNaira(buyQty * PRICE_PER_PC)}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Instant code generation via Paystack, or manual transfer to <strong className="text-white">{BANK_ACCOUNT}</strong>.
                  </p>
                </div>

                <form onSubmit={handlePaystackCheckout} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Number of PCs (₦4,000 each)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={buyQty}
                      onChange={(e) => setBuyQty(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Your name"
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
                    <input
                      type="email"
                      required
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      placeholder="you@email.com"
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">WhatsApp</label>
                      <input
                        type="tel"
                        required
                        value={buyerPhone}
                        onChange={(e) => setBuyerPhone(e.target.value)}
                        placeholder="0803..."
                        className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">School (Optional)</label>
                      <input
                        type="text"
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder="Optional"
                        className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  {payError && (
                    <div className="rounded-xl bg-amber-500/15 border border-amber-500/35 p-3 text-xs text-amber-200">
                      {payError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={payLoading}
                    className="w-full rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 py-3.5 text-sm font-extrabold text-white shadow-lg cursor-pointer"
                  >
                    {payLoading
                      ? 'Opening Paystack...'
                      : `Pay ${formatNaira(buyQty * PRICE_PER_PC)} via Paystack (Instant Code)`}
                  </button>
                </form>

                <div className="pt-3 border-t border-slate-800 text-center space-y-2.5">
                  <p className="text-xs text-slate-400">
                    Or transfer <strong className="text-white">{formatNaira(buyQty * PRICE_PER_PC)}</strong> to{' '}
                    <span className="font-mono font-bold text-cyan-300">{BANK_ACCOUNT}</span> and WhatsApp your receipt:
                  </p>
                  <a
                    href={manualWhatsappUrl(buyQty)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 py-3 text-xs font-bold text-emerald-300"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Send Receipt on WhatsApp (+234 816 233 7303)
                  </a>
                </div>
              </div>
            ) : (
              <div className="text-center space-y-4 py-2">
                <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-extrabold text-white">Payment Verified!</h3>
                <p className="text-xs text-slate-300">
                  Save your unique activation code{issuedCodes.length > 1 ? 's' : ''} below. Enter it inside Sovira PC Doctor on your Windows PC to unlock Lifetime Pro:
                </p>
                <div className="space-y-2">
                  {issuedCodes.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => copyCode(c)}
                      className="w-full rounded-2xl bg-slate-950 border border-emerald-500/40 py-3 px-4 font-mono text-base font-black text-cyan-300 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {c}
                      {copiedCode === c ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
                    </button>
                  ))}
                </div>
                <a
                  href="/api/pc-doctor/download"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 hover:bg-blue-500 py-3.5 text-sm font-bold text-white"
                >
                  <Download className="w-4 h-4" />
                  Download Sovira-PC-Doctor-Setup.exe
                </a>
                <Link href="/pc-doctor-app" className="block text-xs text-cyan-400 hover:underline">
                  Open iPhone Remote Dashboard →
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
