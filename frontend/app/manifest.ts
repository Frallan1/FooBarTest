import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Grocery Together',
    short_name: 'Grocery',
    start_url: '/grocery',
    display: 'standalone',
    background_color: '#f5f2ea',
    theme_color: '#2e6f6b',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }
    ]
  };
}
