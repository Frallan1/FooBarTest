import type { Metadata } from 'next';
import dynamic from 'next/dynamic';
import './globals.css';
import ServiceWorkerRegister from '../components/ServiceWorkerRegister';

const enableMocks = !process.env.NEXT_PUBLIC_API_BASE_URL;
const MockWorker = enableMocks ? dynamic(() => import('../components/MockWorker'), { ssr: false }) : null;

export const metadata: Metadata = {
  title: 'Grocery Together',
  description: 'Shared grocery lists with offline support'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ServiceWorkerRegister />
        {MockWorker ? <MockWorker /> : null}
        {children}
      </body>
    </html>
  );
}
