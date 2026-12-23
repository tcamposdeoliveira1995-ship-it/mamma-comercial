import type { Metadata } from 'next'
import { Inter, Fraunces } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', weight: ['500', '600', '700'] })

export const metadata: Metadata = {
  title: 'Mamma Rota Inteligente',
  description: 'Gestão Comercial Externa — Mamma Mia Salgados',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className={`${inter.variable} ${fraunces.variable} font-sans bg-mm-bg1 text-mm-text antialiased`}>
        {children}
      </body>
    </html>
  )
}
