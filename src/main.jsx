import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { ToastProvider } from './components/ToastProvider';
// Sabse aakhir me — har page ki chhoti safai (src/styles/polish.css).
import './styles/polish.css';

// UI polish chalu / band. ?polish=off us browser me band kar deta hai
// (yaad rehta hai), ?polish=on wapas chalu. Default: chalu.
try {
  const q = new URLSearchParams(window.location.search).get('polish');
  if (q === 'off' || q === 'on') localStorage.setItem('uiPolish', q);
  if (localStorage.getItem('uiPolish') !== 'off') {
    document.documentElement.classList.add('ui-polish');
  }
} catch {
  document.documentElement.classList.add('ui-polish');
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>
);
