import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);
    const reloadFlagKey = 'isipagham_sw_reloaded';
    let refreshing = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadControllerAtBoot || refreshing) return;
      try {
        if (window.sessionStorage.getItem(reloadFlagKey)) return;
        window.sessionStorage.setItem(reloadFlagKey, '1');
      } catch {
        // Ignore sessionStorage restrictions
      }
      refreshing = true;
      window.location.reload();
    });

    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (!registration || typeof registration.update !== 'function') return;
        const checkForUpdate = () => {
          void registration.update().catch(() => undefined);
        };
        checkForUpdate();
        window.addEventListener('focus', checkForUpdate);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            checkForUpdate();
          }
        });
        window.setInterval(checkForUpdate, 5 * 60 * 1000);
      },
      onRegisterError() {
        // Ignore transient/offline service worker registration errors
      },
    });
  } else {
    void (async () => {
      try {
        const hadController = Boolean(navigator.serviceWorker.controller);
        const regs = await navigator.serviceWorker.getRegistrations();
        let removedDevSw = false;
        for (const reg of regs) {
          const scriptUrl =
            reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || '';
          if (!scriptUrl.endsWith('firebase-messaging-sw.js')) {
            await reg.unregister();
            removedDevSw = true;
          }
        }
        if ('caches' in window) {
          const keys = await window.caches.keys();
          await Promise.all(
            keys
              .filter(
                (k) =>
                  k.includes('workbox') ||
                  k.includes('app-assets') ||
                  k.includes('pages-cache') ||
                  k.includes('physics-lessons')
              )
              .map((k) => window.caches.delete(k))
          );
        }
        if (
          removedDevSw &&
          hadController &&
          !window.sessionStorage.getItem('isipagham_dev_sw_purged')
        ) {
          window.sessionStorage.setItem('isipagham_dev_sw_purged', '1');
          window.location.reload();
        }
      } catch {
        // Ignore SW cleanup errors in unsupported contexts
      }
    })();
  }
}

createRoot(document.getElementById('root')!).render(<App />);
