import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, DM_Sans } from 'next/font/google'
import { Interactions } from '@/components/interactions'
import { BRAND } from '@/lib/brand'
import './globals.css'

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-bricolage',
})
const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans' })

export const metadata: Metadata = {
  title: `${BRAND.name} - AI employees you pull out of one jelly`,
  description: `${BRAND.name} lets you hire self-improving AI employees in plain words. Assign tasks, share context between agents, and teach them with feedback.`,
  applicationName: BRAND.name,
}

export const viewport: Viewport = {
  themeColor: '#f6f7fb',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${dmSans.variable} bg-background`}
    >
      <body className="font-sans antialiased">
        <Interactions />
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
