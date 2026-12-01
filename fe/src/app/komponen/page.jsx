import { notFound } from 'next/navigation'
import { ComponentGallery } from './ComponentGallery'

export const metadata = { title: 'Komponen' }

// Galeri design system untuk dibandingkan dengan prototipe HTML. Hanya ada saat pengembangan.
export default function ComponentsPage() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <ComponentGallery />
}
