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

const uml=location.pathname==='/tools/uml-studio' && new URLSearchParams(location.search).get('workspace')==='full';
const UmlStudio=lazy(()=>import('./components/tools/subtools/UmlStudio'));
createRoot(document.getElementById('root')!).render(uml ?
  <Suspense fallback="Cargando UML…"><UmlStudio standalone/></Suspense> :
  <StrictMode>
    <ThemeProvider><AuthProvider><App /></AuthProvider></ThemeProvider>
  </StrictMode>,
);
