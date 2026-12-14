import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json({
    success: true,
    disabled: true,
    message: 'Automated SEO reports are disabled until they use verified site data.',
    emailsSent: 0,
  })
}
