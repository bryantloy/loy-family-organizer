import './globals.css';
import './loy-design.css';
import ServiceWorker from '@/components/ServiceWorker';

export const metadata = {
  title: 'Loy Family',
  description: 'Where we\'re staying, school and sports for the Loy family.',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Loy Family', statusBarStyle: 'black-translucent' },
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#07111f',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
