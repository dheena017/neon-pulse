import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { setBootProgress } from './boot.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

setBootProgress(42);

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
