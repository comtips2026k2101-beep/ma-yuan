import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import { ThemeProvider } from '@/components/ThemeProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'Ma YUAN — Fine Thai Kitchen & Ordering App',
  description:
    'สั่งอาหารไทยปรุงสดระดับพรีเมียมกว่า 56 รายการจากครัว Ma YUAN รวดเร็ว สะอาดตา แจ้งเตือนสถานะออเดอร์ทันที รองรับทั้ง iPhone และ Android',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Ma YUAN',
  },
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#0F3D2E',
};

const themeInitScript = `
(function(){
  try {
    var p = localStorage.getItem('mayuan_palette') || 'emerald';
    var m = localStorage.getItem('mayuan_mode') || 'light';
    document.documentElement.setAttribute('data-palette', p);
    document.documentElement.setAttribute('data-mode', m);
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" data-palette="emerald" data-mode="light" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Prompt:wght@400;500;600;700&family=Sarabun:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ThemeProvider>
          {children}
          <Toaster
            position="top-center"
            richColors
            toastOptions={{
              style: {
                fontFamily: "'Prompt', 'Sarabun', sans-serif",
                borderRadius: '16px',
              },
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
