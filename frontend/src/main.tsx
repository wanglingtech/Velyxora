import {StrictMode, Suspense, lazy} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { AuthProvider } from './auth/AuthContext';
import { ThemeProvider } from './theme/ThemeContext';
import { themeService } from './services/themeService';
import { settingsService } from './services/settingsService';

// Apply persisted preferences before the first paint so the loader, modals and
// decorative scenes already honour the active theme and reduced motion.
themeService.applyStoredTheme();
settingsService.getSettings();

const studio=location.pathname==='/tools/web-studio' && new URLSearchParams(location.search).has('workspace');
const WebStudio=lazy(()=>import('./components/tools/subtools/WebStudio'));
createRoot(document.getElementById('root')!).render(studio ?
  <Suspense fallback="Cargando editor…"><WebStudio standaloneTab/></Suspense> :
  <StrictMode>
    <ThemeProvider><AuthProvider><App /></AuthProvider></ThemeProvider>
  </StrictMode>,
);
