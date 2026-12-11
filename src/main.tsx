import { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';

// Register PWA service worker for offline resilience without interrupting live sessions
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onNeedRefresh() {
      // Apply updated service worker cleanly on next manual reload instead of interrupting active tours
    },
  });
}

function isStandalonePwaRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const pathname = window.location.pathname.toLowerCase();
  if (pathname === '/pwa' || pathname.startsWith('/pwa/')) return true;
  const params = new URLSearchParams(window.location.search);
  const appParam = (params.get('app') || '').toLowerCase();
  if (appParam === 'pwa' || appParam === 'android' || appParam === 'mobile') return true;
  if (window.location.hash.toLowerCase().includes('pwa')) return true;
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isStandalone && window.innerWidth < 768;
}

const PwaStandaloneApp = lazy(() => import('./PwaStandaloneApp.tsx'));
const DesktopTwinApp = lazy(() => import('./App.tsx'));

const pwaOnly = isStandalonePwaRoute();

createRoot(document.getElementById('root')!).render(
  <Suspense
    fallback={
      <div className="w-screen h-[100dvh] flex items-center justify-center bg-[#F2F2F7] text-slate-700 text-sm font-medium">
        {pwaOnly ? 'Cargando Alerta Zaracay...' : 'Cargando Santo Domingo 3D...'}
      </div>
    }
  >
    {pwaOnly ? <PwaStandaloneApp /> : <DesktopTwinApp />}
  </Suspense>,
);
