import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Globally block Chrome / Android WebView pull-to-refresh during gameplay & menus
let lastTouchY = 0;
window.addEventListener(
  'touchstart',
  (e) => {
    if (e.touches.length === 1) {
      lastTouchY = e.touches[0].clientY;
    }
  },
  { passive: true },
);
window.addEventListener(
  'touchmove',
  (e) => {
    const target = e.target as HTMLElement | null;
    const scrollHost = target?.closest?.('.modal-scroll') as HTMLElement | null;
    if (scrollHost) {
      const currentY = e.touches[0]?.clientY ?? lastTouchY;
      const pullingDown = currentY > lastTouchY;
      if (scrollHost.scrollTop <= 0 && pullingDown && e.cancelable) {
        e.preventDefault();
      }
      lastTouchY = currentY;
      return;
    }
    if (e.cancelable) {
      e.preventDefault();
    }
  },
  { passive: false },
);

createRoot(document.getElementById('root')!).render(<App />);
