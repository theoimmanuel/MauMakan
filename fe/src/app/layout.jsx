import { Fredoka, Plus_Jakarta_Sans } from 'next/font/google'
import App from '@/App'
import '@/index.css'

const fredoka = Fredoka({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-fredoka',
  display: 'swap',
})

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
})

export const metadata = {
  title: { default: 'Mau Makan Apa?', template: '%s · Mau Makan Apa?' },
  description: 'Rekomendasi makanan sesuai mood, budget, dan lokasimu.',
  icons: { icon: '/favicon.svg' },
}

export const viewport = {
  themeColor: '#fff6e9',
  viewportFit: 'cover',
}

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${fredoka.variable} ${jakarta.variable}`}>
      <body>
        <App>{children}</App>
      </body>
    </html>
  )
}
