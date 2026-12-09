import type { Metadata } from 'next'
import PcDoctorLanding from './PcDoctorLanding'

export const metadata: Metadata = {
  title: 'Sovira PC Doctor | Windows PC Health & iPhone Remote Control',
  description:
    'Monitor Windows PC health scores (0–100), clean junk files, check startup apps, and restart PCs right from your iPhone. Built by Sovira for individuals and Nigerian school CBT labs.',
  alternates: {
    canonical: 'https://www.sovira.com.ng/pc-doctor',
  },
  openGraph: {
    title: 'Sovira PC Doctor | Windows PC Health & iPhone Remote Control',
    description:
      'Keep every Windows PC fast and exam-ready. Live 60-second health checks, one-tap junk cleaning, and secure pairing-code remote control from your iPhone.',
    url: 'https://www.sovira.com.ng/pc-doctor',
    siteName: 'Sovira',
    type: 'website',
  },
}

export default function PcDoctorPage() {
  return <PcDoctorLanding />
}
