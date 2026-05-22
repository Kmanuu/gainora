import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// PWA — registra el service worker en producción para que Gainora sea
// instalable como app desde el navegador (Adriana: 60% del tiempo en móvil).
// Sólo en producción: en dev queremos hot-reload sin cache de servicio.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      // Si falla el registro, no rompemos la app — sólo perdemos la PWA.
      console.warn('Service worker no registrado:', err);
    });
  });
}
