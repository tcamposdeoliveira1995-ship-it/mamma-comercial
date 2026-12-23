import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Mamma Rota Inteligente',
  description: 'Gestão Comercial Externa — Mamma Mia Salgados',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className={`${inter.className} bg-mm-bg1 text-mm-text antialiased`}>
        {children}
      </body>
    </html>
  )
}
