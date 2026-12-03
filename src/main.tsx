import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

try {
  registerSW({ immediate: true });
} catch {
  // Gracefully ignore in environments without service worker support
}

createRoot(document.getElementById('root')!).render(<App />);
