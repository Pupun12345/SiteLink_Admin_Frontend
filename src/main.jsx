import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { ToastProvider } from './components/ToastProvider';
// Sabse aakhir me — har page ki chhoti safai (src/styles/polish.css).
import './styles/polish.css';
// Admin UI v2 — dashboard jaisi design har page par (src/styles/v2/).
import './styles/v2/index.css';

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

// UI v2 (naya page design) — ?v2=off se purana design (yaad rehta hai),
// ?v2=on se wapas. Default: chalu.
try {
  const q = new URLSearchParams(window.location.search).get('v2');
  if (q === 'off' || q === 'on') localStorage.setItem('uiV2', q);
  if (localStorage.getItem('uiV2') !== 'off') {
    document.documentElement.classList.add('ui-v2');
  }
} catch {
  document.documentElement.classList.add('ui-v2');
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>
);
