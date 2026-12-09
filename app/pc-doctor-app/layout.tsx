import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title: 'Sovira PC Doctor — Remote Dashboard',
  description: 'iPhone-friendly remote control dashboard for monitoring and maintaining paired Windows PCs.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'PC Doctor',
  },
}

export const viewport: Viewport = {
  themeColor: '#070B14',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
}

export default function PcDoctorAppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 antialiased selection:bg-blue-600 selection:text-white">
      {children}
    </div>
  )
}
