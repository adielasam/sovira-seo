import { NextResponse } from 'next/server'

const DEFAULT_INSTALLER_URL =
  'https://github.com/adielasam/sovira-seo/releases/latest/download/Sovira-PC-Doctor-Setup.exe'

export async function GET() {
  const targetUrl =
    process.env.NEXT_PUBLIC_PC_DOCTOR_DOWNLOAD_URL?.trim() || DEFAULT_INSTALLER_URL

  return NextResponse.redirect(targetUrl, { status: 302 })
}
