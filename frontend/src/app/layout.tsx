import type { Metadata, Viewport } from 'next';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Mawid | موعد', template: '%s · Mawid' },
  description: 'Appointment management for clinics and service centers',
  applicationName: 'موعد',
  appleWebApp: { capable: true, title: 'موعد', statusBarStyle: 'default' },
  icons: { icon: '/icon.svg', apple: '/apple-touch-icon.png' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#2563eb' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" data-theme="light" data-font-size="md" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try{var p=JSON.parse(localStorage.getItem('mawid_prefs')||'{}');var h=document.documentElement;if(p.theme)h.dataset.theme=p.theme;if(p.fontSize)h.dataset.fontSize=p.fontSize;if(p.language){h.lang=p.language;h.dir=p.language==='ar'?'rtl':'ltr'}}catch(e){}` }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
