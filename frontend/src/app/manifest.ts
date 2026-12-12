import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'موعد | Mawid — إدارة المواعيد',
    short_name: 'موعد',
    description: 'Appointment management for clinics and service centers',
    id: '/',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    lang: 'ar',
    dir: 'rtl',
    background_color: '#f3f4f6',
    theme_color: '#2563eb',
    categories: ['medical', 'productivity', 'business'],
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'حجز موعد', short_name: 'حجز', url: '/appointments/new', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
      { name: 'المواعيد', short_name: 'المواعيد', url: '/appointments', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
