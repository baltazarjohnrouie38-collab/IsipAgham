import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);
    const reloadTsKey = 'isipagham_sw_reload_ts';
    let refreshing = false;

    const triggerReloadOnce = () => {
      if (!hadControllerAtBoot || refreshing) return;
      try {
        const lastReload = Number(window.sessionStorage.getItem(reloadTsKey) || '0');
        if (Number.isFinite(lastReload) && Date.now() - lastReload < 15000) {
          return;
        }
        window.sessionStorage.setItem(reloadTsKey, String(Date.now()));
      } catch {
        // Ignore sessionStorage restrictions
      }
      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', triggerReloadOnce);

    const activateWaitingWorker = (registration: ServiceWorkerRegistration) => {
      if (registration.waiting) {
        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            installing.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      });
    };

    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        activateWaitingWorker(registration);
        if (typeof registration.update !== 'function') return;
        const checkForUpdate = () => {
          void registration.update().catch(() => undefined);
        };
        checkForUpdate();
        window.addEventListener('focus', checkForUpdate);
        window.addEventListener('online', checkForUpdate);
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
