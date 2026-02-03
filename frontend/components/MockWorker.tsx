'use client';

import { useEffect } from 'react';

export default function MockWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;
    if (typeof window === 'undefined') return;

    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

    let isActive = true;

    (async () => {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();

        const registrationsByScript = (scriptName: string) =>
          registrations.filter((reg) => {
            const scripts = [reg.active?.scriptURL, reg.installing?.scriptURL, reg.waiting?.scriptURL].filter(
              (url): url is string => Boolean(url)
            );
            return scripts.some((url) => url.includes(scriptName));
          });

        if (apiBaseUrl) {
          const mswRegs = registrationsByScript('/mockServiceWorker.js');
          if (mswRegs.length > 0) {
            await Promise.all(mswRegs.map((reg) => reg.unregister()));
          }
          return;
        }

        const legacy = registrationsByScript('/sw.js');
        if (legacy.length > 0) {
          await Promise.all(legacy.map((reg) => reg.unregister()));
        }
      } else if (apiBaseUrl) {
        return;
      }

      // Dynamically import both msw and handlers to avoid bundling issues
      const [{ http, HttpResponse }, { setupWorker }] = await Promise.all([
        import('msw'),
        import('msw/browser')
      ]);

      if (!isActive) return;

      // Define handlers inline to avoid static import issues
      const { handlers } = await import('../lib/mocks/handlers');

      const worker = setupWorker(...handlers);
      await worker.start({
        onUnhandledRequest: 'bypass',
        serviceWorker: { url: '/mockServiceWorker.js' }
      });
    })();

    return () => {
      isActive = false;
    };
  }, []);

  return null;
}
