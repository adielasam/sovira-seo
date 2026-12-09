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
  Monitor,
  Building2,
  User,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  MessageCircle,
  Sparkles,
  X,
  Download,
} from 'lucide-react'

const DASHBOARD_APP_URL =
  process.env.NEXT_PUBLIC_PC_DOCTOR_APP_URL || '/pc-doctor-app'
const WHATSAPP_NUMBER = '2348162337303'

const features = [
  {
    icon: Activity,
    title: '60-Second Live Health Score (0–100)',
    description:
      'A lightweight Windows background agent silently checks CPU load, RAM pressure, disk space, startup apps, and temp junk every 60 seconds — turning complex diagnostics into one clear 0–100 score.',
    badge: 'Automated',
    accent: 'from-blue-500/20 to-cyan-500/10 border-blue-500/30 text-blue-400',
  },
  {
    icon: Smartphone,
    title: 'iPhone Remote Control Dashboard',
    description:
      'Open pc-doctor.sovira.com.ng on your iPhone anywhere. See every connected PC live with oversized, thumb-friendly buttons for Scan Now, Clean Junk, and Restart PC.',
    badge: 'Mobile-First',
    accent: 'from-cyan-500/20 to-teal-500/10 border-cyan-500/30 text-cyan-400',
  },
  {
    icon: Lock,
    title: 'Owner Pairing Code Security',
    description:
      'Zero unauthorized access. Every PC generates a strict owner-verified pairing code that must be entered physically on that Windows computer before remote control is unlocked.',
    badge: 'Zero-Trust',
    accent: 'from-emerald-500/20 to-green-500/10 border-emerald-500/30 text-emerald-400',
  },
  {
    icon: Trash2,
    title: 'One-Tap Junk & Startup Cleanup',
    description:
      'Instantly clear gigabytes of Windows temporary files and spot heavy startup programs dragging down boot times — without touching student exams, documents, or installed apps.',
    badge: 'Safe Clean',
    accent: 'from-amber-500/20 to-orange-500/10 border-amber-500/30 text-amber-400',
  },
  {
    icon: Building2,
    title: 'Built for Schools & CBT Labs (SpringDrill Ready)',
    description:
      'Already trust Sovira & SpringDrill for school exams? Keep 10 to 200+ lab computers clean, fast, and crash-free before WAEC, NECO, or termly CBT sessions from one phone.',
    badge: 'For Schools',
    accent: 'from-indigo-500/20 to-purple-500/10 border-indigo-500/30 text-indigo-400',
  },
]

const pricingPlans = [
  {
    id: 'trial',
    name: '14-Day Free Trial',
    audience: 'Test on your PCs',
    icon: Sparkles,
    monthlyNaira: 0,
    termlyNaira: 0,
    priceLabel: '₦0',
    periodLabel: 'for 14 days',
    description: 'Try Sovira PC Doctor with your iPhone and up to 2 Windows PCs — no card required.',
    cta: 'Start Free Trial',
    popular: false,
    features: [
      'Up to 2 Windows PCs',
      'Live 60-second Health Score (0–100)',
      'iPhone Remote Scan Now & Clean Junk',
      'Secure 6-digit owner pairing code',
      'Startup apps & temp files report',
    ],
  },
  {
    id: 'individual',
    name: 'Individual Pro',
    audience: 'For personal & business PCs',
    icon: User,
    monthlyNaira: 3500,
    termlyNaira: 9000,
    description: 'Perfect for founders, creators, teachers, and home offices managing personal Windows machines.',
    cta: 'Start 14-Day Free Trial',
    popular: false,
    features: [
      'Up to 5 Windows PCs',
      'Full iPhone Remote Control (Scan, Clean, Restart)',
      '60-second background health monitoring',
      'Automatic low-disk & high-RAM alerts',
      'Email & WhatsApp support',
    ],
  },
  {
    id: 'school',
    name: 'School CBT Lab',
    audience: 'Most popular for Nigerian schools',
    icon: Building2,
    monthlyNaira: 25000,
    termlyNaira: 65000,
    description: 'Designed for computer labs and SpringDrill exam centers that need zero downtime on exam day.',
    cta: 'Book School Trial on WhatsApp',
    popular: true,
    isSchool: true,
    features: [
      'Up to 40 Windows Lab PCs',
      'One-screen lab health overview on iPhone',
      'Remote Clean Junk & Restart for frozen lab PCs',
      'Pre-exam CBT Readiness checklist',
      'Dedicated WhatsApp onboarding & setup support',
      'Discounted bundle for SpringDrill partner schools',
    ],
  },
  {
    id: 'campus',
    name: 'Multi-Campus / ICT Center',
    audience: 'Large schools & cyber cafes',
    icon: Monitor,
    monthlyNaira: 60000,
    termlyNaira: 150000,
    description: 'For large institutions, universities, and multi-hall CBT centers managing 100+ systems.',
    cta: 'Talk to Sales on WhatsApp',
    popular: false,
    isSchool: true,
    features: [
      'Up to 150 Windows PCs',
      'Multiple ICT Admin logins',
      'Priority remote troubleshooting assistance',
      'Custom lab grouping (Lab A, Lab B, Staff)',
      'Termly or annual school invoice & receipt',
    ],
  },
]

function formatNaira(amount: number) {
  return '₦' + amount.toLocaleString('en-NG')
}

export default function PcDoctorLanding() {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'termly'>('monthly')
  const [demoAction, setDemoAction] = useState<string | null>(null)
  const [demoScore, setDemoScore] = useState(86)
  const [demoTempMb, setDemoTempMb] = useState(840)
  const [trialModalOpen, setTrialModalOpen] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState('14-Day Free Trial')
  const [trialSubmitted, setTrialSubmitted] = useState(false)
  const [trialForm, setTrialForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    organizationType: 'school',
    pcCount: '20',
  })

  const runInteractiveDemo = (action: 'scan' | 'clean' | 'restart') => {
    setDemoAction(action)
    setTimeout(() => {
      if (action === 'clean') {
        setDemoTempMb(12)
        setDemoScore(96)
      } else if (action === 'scan') {
        setDemoScore((prev) => (prev < 90 ? 89 : prev))
      }
      setDemoAction(null)
    }, 1100)
  }

  const schoolWhatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    'Hello Sovira Team, I want to set up Sovira PC Doctor for our school computer lab. Please share onboarding details.'
  )}`

  const openTrialModal = (planName: string) => {
    setSelectedPlan(planName)
    setTrialSubmitted(false)
    setTrialModalOpen(true)
  }

  const handleTrialSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await fetch('https://formsubmit.co/ajax/microsoftportharcourt@gmail.com', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          _subject: `New Sovira PC Doctor Trial Request (${selectedPlan})`,
          plan: selectedPlan,
          ...trialForm,
        }),
      })
    } catch {
      // Proceed gracefully even if offline/blocked
    }
    setTrialSubmitted(true)
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#060B18] text-slate-100 selection:bg-blue-600 selection:text-white">
      <Navbar />

      <main className="flex-1 pt-24">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden py-16 sm:py-24 px-4 sm:px-6 lg:px-8">
          {/* Ambient Glows */}
          <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] h-[480px] rounded-full bg-blue-600/20 blur-[130px]" />
          <div className="pointer-events-none absolute top-48 right-0 w-[420px] h-[420px] rounded-full bg-cyan-500/10 blur-[120px]" />

          <div className="max-w-7xl mx-auto relative z-10">
            <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              {/* Left Copy */}
              <div className="lg:col-span-6 space-y-7">
                <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs sm:text-sm font-semibold">
                  <ShieldCheck className="w-4 h-4 text-cyan-400" />
                  <span>Sovira PC Doctor • Trusted by SpringDrill Schools</span>
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
                  Maintain Every Windows PC —{' '}
                  <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-emerald-400 bg-clip-text text-transparent">
                    Right From Your iPhone.
                  </span>
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                  Sovira PC Doctor monitors CPU, RAM, disk space, startup apps, and junk files every{' '}
                  <strong className="text-white">60 seconds</strong>, calculates a live{' '}
                  <strong className="text-white">0–100 Health Score</strong>, and lets you scan, clean junk, or restart any paired Windows PC from your phone.
                </p>

                <div className="flex flex-col sm:flex-row gap-3.5 pt-1">
                  <button
                    onClick={() => openTrialModal('14-Day Free Trial')}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] px-7 py-4 text-base font-bold text-white shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
                  >
                    Start 14-Day Free Trial
                    <ArrowRight className="w-5 h-5" />
                  </button>

                  <a
                    href={schoolWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 px-6 py-4 text-base font-bold text-emerald-300 transition-all"
                  >
                    <MessageCircle className="w-5 h-5" />
                    WhatsApp for Schools
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-400 pt-2">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    No credit card for trial
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Owner pairing code lock
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Pay in Naira (₦)
                  </span>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
                  <a
                    href={DASHBOARD_APP_URL}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-400 hover:text-cyan-300 transition-colors"
                  >
                    Open Remote Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="/api/pc-doctor/download"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white transition-colors"
                  >
                    <Download className="w-4 h-4 text-blue-400" />
                    Download Windows Agent (.exe)
                  </a>
                </div>
              </div>

              {/* Right Interactive Product Preview (iPhone + Windows Agent Mockup) */}
              <div className="lg:col-span-6">
                <div className="relative mx-auto max-w-xl">
                  {/* Windows Desktop Agent Card behind */}
                  <div className="rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl p-5 sm:p-6 backdrop-blur-xl">
                    <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="text-sm font-bold text-white">LAB-PC-04 • Windows 11 Pro</span>
                      </div>
                      <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Paired • Live 60s
                      </span>
                    </div>

                    {/* Score + Metrics */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 py-5 items-center">
                      <div className="sm:col-span-5 flex flex-col items-center justify-center bg-slate-950/70 rounded-2xl p-4 border border-slate-800/80">
                        <div className="relative w-28 h-28 flex items-center justify-center">
                          <svg className="w-28 h-28 -rotate-90" viewBox="0 0 120 120">
                            <circle
                              cx="60"
                              cy="60"
                              r="50"
                              fill="none"
                              stroke="#1e293b"
                              strokeWidth="10"
                            />
                            <circle
                              cx="60"
                              cy="60"
                              r="50"
                              fill="none"
                              stroke={demoScore >= 90 ? '#10b981' : '#3b82f6'}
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
                          {demoScore >= 90 ? 'Exam Ready' : 'Good — Junk Found'}
                        </span>
                      </div>

                      <div className="sm:col-span-7 grid grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
                          <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                            <Cpu className="w-3.5 h-3.5 text-blue-400" /> CPU Load
                          </div>
                          <div className="text-lg font-bold text-white">24%</div>
                        </div>
                        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
                          <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                            <MemoryStick className="w-3.5 h-3.5 text-cyan-400" /> RAM Used
                          </div>
                          <div className="text-lg font-bold text-white">52%</div>
                        </div>
                        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
                          <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                            <HardDrive className="w-3.5 h-3.5 text-indigo-400" /> Disk Free
                          </div>
                          <div className="text-lg font-bold text-white">148 GB</div>
                        </div>
                        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
                          <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                            <Trash2 className="w-3.5 h-3.5 text-amber-400" /> Temp Junk
                          </div>
                          <div className="text-lg font-bold text-white transition-all">
                            {demoTempMb} MB
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Interactive iPhone Remote Control Buttons */}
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
                          Restart PC
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* TRUST BAR FOR SCHOOLS / SPRINGDRILL */}
        <section className="border-y border-slate-800/80 bg-slate-950/60 py-8 px-4">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
            <div>
              <p className="text-xs uppercase tracking-widest font-bold text-cyan-400">
                From the Makers of Sovira &amp; SpringDrill
              </p>
              <p className="text-base sm:text-lg font-semibold text-white mt-1">
                Already using us for school exams &amp; digital tools? Now let us keep every lab PC healthy too.
              </p>
            </div>
            <a
              href={schoolWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-white text-slate-950 hover:bg-slate-200 font-bold text-sm px-5 py-3 transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              Ask About School Bundles
            </a>
          </div>
        </section>

        {/* 5 FEATURES SECTION */}
        <section id="features" className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-3xl mx-auto mb-14">
              <span className="text-xs font-bold uppercase tracking-widest text-blue-400">
                5 Powerful Capabilities
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white mt-2">
                Everything you need to keep Windows PCs fast, clean, and under your control
              </h2>
              <p className="text-slate-400 mt-4 text-base sm:text-lg">
                Zero bloatware. Zero complicated IT dashboards. Just clear health scores and instant mobile actions.
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {features.map((feature, idx) => {
                const Icon = feature.icon
                return (
                  <div
                    key={feature.title}
                    className={`rounded-3xl bg-slate-900/70 border border-slate-800 hover:border-blue-500/40 p-7 transition-all flex flex-col justify-between ${
                      idx === 4 ? 'md:col-span-2 lg:col-span-1' : ''
                    }`}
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

              {/* Bonus Architecture Safety Card */}
              <div className="rounded-3xl bg-gradient-to-br from-blue-950/70 to-slate-900 border border-blue-500/30 p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300">
                      <Zap className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-blue-500/20 text-blue-200">
                      Isolated Cloud
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-white mb-3">
                    Dedicated Subdomain App
                  </h3>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                    Runs on its own dedicated cloud app at{' '}
                    <span className="font-mono text-cyan-300">pc-doctor.sovira.com.ng</span> for
                    ultra-fast iPhone loading and maximum uptime.
                  </p>
                </div>
                <a
                  href={DASHBOARD_APP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-cyan-300 hover:text-white transition-colors"
                >
                  Launch Dashboard App <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="py-20 px-4 sm:px-6 lg:px-8 bg-slate-950/70 border-y border-slate-800/80">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <span className="text-xs font-bold uppercase tracking-widest text-cyan-400">
                3-Minute Setup
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white mt-2">
                How owner-verified pairing works
              </h2>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {[
                {
                  step: '01',
                  title: 'Install Windows Agent',
                  desc: 'Install our tiny Electron desktop app on any Windows 10 or 11 computer. It runs quietly in the system tray.',
                },
                {
                  step: '02',
                  title: 'Enter Unique Pairing Code',
                  desc: 'Tap "Add PC" on pc-doctor.sovira.com.ng to generate a one-time code, then enter it directly on the Windows PC.',
                },
                {
                  step: '03',
                  title: 'Control From Your iPhone',
                  desc: 'Watch live 60-second health scores and tap Scan Now, Clean Junk, or Restart PC from anywhere.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-3xl bg-slate-900 border border-slate-800 p-7 relative"
                >
                  <div className="text-4xl font-black text-blue-500/25 mb-3">{item.step}</div>
                  <h3 className="text-xl font-bold text-white mb-2">{item.title}</h3>
                  <p className="text-slate-400 text-sm sm:text-base leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PRICING IN NAIRA */}
        <section id="pricing" className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-3xl mx-auto mb-10">
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                Transparent Naira Pricing
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white mt-2">
                Affordable plans for individuals and Nigerian schools
              </h2>
              <p className="text-slate-400 mt-3 text-base sm:text-lg">
                Start with a 14-day free trial. Pay easily in Naira with zero dollar-card stress.
              </p>

              {/* Billing Toggle */}
              <div className="inline-flex items-center p-1.5 mt-7 rounded-2xl bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    billingCycle === 'monthly'
                      ? 'bg-blue-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('termly')}
                  className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    billingCycle === 'termly'
                      ? 'bg-blue-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Per Term (Save ~15%)
                </button>
              </div>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {pricingPlans.map((plan) => {
                const Icon = plan.icon
                const price =
                  plan.monthlyNaira === 0
                    ? '₦0'
                    : formatNaira(
                        billingCycle === 'monthly' ? plan.monthlyNaira : plan.termlyNaira
                      )
                const period =
                  plan.monthlyNaira === 0
                    ? '14 days free'
                    : billingCycle === 'monthly'
                    ? '/month'
                    : '/term (3 mos)'

                return (
                  <div
                    key={plan.id}
                    className={`rounded-3xl p-7 flex flex-col justify-between border transition-all ${
                      plan.popular
                        ? 'bg-gradient-to-b from-blue-950/90 to-slate-900 border-blue-500 shadow-2xl shadow-blue-600/20 ring-1 ring-blue-400/40'
                        : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-blue-400">
                          <Icon className="w-5 h-5" />
                        </div>
                        {plan.popular && (
                          <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-600 text-white">
                            Best for Schools
                          </span>
                        )}
                      </div>

                      <h3 className="text-xl font-extrabold text-white">{plan.name}</h3>
                      <p className="text-xs font-medium text-cyan-400 mt-0.5">{plan.audience}</p>

                      <div className="mt-5 mb-4 flex items-baseline gap-1.5">
                        <span className="text-3xl sm:text-4xl font-black text-white">{price}</span>
                        <span className="text-xs text-slate-400 font-medium">{period}</span>
                      </div>

                      <p className="text-sm text-slate-400 mb-6">{plan.description}</p>

                      <ul className="space-y-3 text-sm text-slate-300 mb-8">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2.5">
                            <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {plan.isSchool ? (
                      <a
                        href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                          `Hello Sovira Team, I am interested in the Sovira PC Doctor "${plan.name}" plan (${price} ${period}).`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 px-4 text-sm font-bold transition-all ${
                          plan.popular
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            : 'bg-slate-800 hover:bg-slate-700 text-white'
                        }`}
                      >
                        <MessageCircle className="w-4 h-4" />
                        {plan.cta}
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openTrialModal(plan.name)}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 px-4 text-sm font-bold bg-blue-600 hover:bg-blue-500 text-white transition-all cursor-pointer"
                      >
                        {plan.cta}
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* SCHOOL WHATSAPP CTA BANNER */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 pb-24">
          <div className="max-w-5xl mx-auto rounded-3xl bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-600 p-8 sm:p-12 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-8 shadow-2xl shadow-blue-600/20">
            <div className="space-y-3 max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                Managing a School CBT Lab or ICT Room?
              </h2>
              <p className="text-blue-100 text-sm sm:text-base leading-relaxed">
                Chat with the Sovira team directly on WhatsApp. We&apos;ll help you install the Windows Agent across your lab and connect your iPhone in under 15 minutes.
              </p>
            </div>
            <div className="flex flex-col gap-3 shrink-0 w-full sm:w-auto">
              <a
                href={schoolWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-950 hover:bg-slate-900 text-white font-bold px-7 py-4 text-base shadow-lg transition-all"
              >
                <MessageCircle className="w-5 h-5 text-emerald-400" />
                Chat on WhatsApp
              </a>
              <Link
                href="/contact"
                className="text-center text-xs font-semibold text-blue-100 hover:text-white underline"
              >
                Or send us an email via Sovira Contact
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      {/* FREE TRIAL SIGNUP MODAL */}
      {trialModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-6 sm:p-8 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setTrialModalOpen(false)}
              aria-label="Close modal"
              className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {!trialSubmitted ? (
              <>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/15 text-blue-300 text-xs font-bold mb-3">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {selectedPlan}
                </div>
                <h3 className="text-2xl font-extrabold text-white">Start Your Free Trial</h3>
                <p className="text-sm text-slate-400 mt-1 mb-6">
                  Get instant access to the Sovira PC Doctor iPhone dashboard and Windows Agent installer.
                </p>

                <form onSubmit={handleTrialSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={trialForm.fullName}
                      onChange={(e) => setTrialForm({ ...trialForm, fullName: e.target.value })}
                      placeholder="e.g. Mr. Chinedu Okafor"
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-4 py-3 text-sm text-white focus:border-blue-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={trialForm.email}
                      onChange={(e) => setTrialForm({ ...trialForm, email: e.target.value })}
                      placeholder="you@school.edu.ng"
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-4 py-3 text-sm text-white focus:border-blue-500 outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        WhatsApp Number
                      </label>
                      <input
                        type="tel"
                        required
                        value={trialForm.phone}
                        onChange={(e) => setTrialForm({ ...trialForm, phone: e.target.value })}
                        placeholder="0803 000 0000"
                        className="w-full rounded-xl bg-slate-950 border border-slate-700 px-4 py-3 text-sm text-white focus:border-blue-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Number of PCs
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={trialForm.pcCount}
                        onChange={(e) => setTrialForm({ ...trialForm, pcCount: e.target.value })}
                        className="w-full rounded-xl bg-slate-950 border border-slate-700 px-4 py-3 text-sm text-white focus:border-blue-500 outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Account Type
                    </label>
                    <select
                      value={trialForm.organizationType}
                      onChange={(e) =>
                        setTrialForm({ ...trialForm, organizationType: e.target.value })
                      }
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-4 py-3 text-sm text-white focus:border-blue-500 outline-none"
                    >
                      <option value="school">School / CBT Lab</option>
                      <option value="individual">Individual / Home PC</option>
                      <option value="business">Office / Cyber Cafe</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-2xl bg-blue-600 hover:bg-blue-500 py-3.5 text-sm font-bold text-white shadow-lg transition-all cursor-pointer"
                  >
                    Activate Free Trial
                  </button>
                </form>
              </>
            ) : (
              <div className="text-center py-4 space-y-4">
                <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-extrabold text-white">You&apos;re In!</h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Your 14-day free trial request has been recorded. Create your remote control login now on the dedicated PC Doctor dashboard:
                </p>
                <a
                  href={`${DASHBOARD_APP_URL}?email=${encodeURIComponent(trialForm.email)}`}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 hover:bg-blue-500 py-3.5 px-5 text-sm font-bold text-white"
                >
                  Open PC Doctor Dashboard
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="/api/pc-doctor/download"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-800 hover:bg-slate-700 py-3 px-5 text-xs font-bold text-cyan-300"
                >
                  <Download className="w-4 h-4" />
                  Download Sovira-PC-Doctor-Setup.exe (Windows)
                </a>
                <a
                  href={schoolWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-xs font-semibold text-emerald-400 hover:underline pt-1"
                >
                  Need help installing on lab PCs? Message us on WhatsApp
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
