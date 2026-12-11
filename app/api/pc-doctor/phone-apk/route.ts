import { NextResponse } from 'next/server'

const DEFAULT_PHONE_APK_URL =
  'https://github.com/adielasam/sovira-seo/releases/latest/download/Sovira-Phone-Link.apk'

export async function GET() {
  const targetUrl =
    process.env.NEXT_PUBLIC_PC_DOCTOR_PHONE_APK_URL?.trim() || DEFAULT_PHONE_APK_URL

  return NextResponse.redirect(targetUrl, { status: 302 })
}
