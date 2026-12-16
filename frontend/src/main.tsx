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
const uml=location.pathname==='/tools/uml-studio' && new URLSearchParams(location.search).get('workspace')==='full';
const UmlStudio=lazy(()=>import('./components/tools/subtools/UmlStudio'));
const cv=location.pathname==='/tools/cv-studio' && new URLSearchParams(location.search).get('workspace')==='full';
const CvStudio=lazy(()=>import('./components/tools/subtools/CvStudio'));
createRoot(document.getElementById('root')!).render(cv ?
  <Suspense fallback="Cargando CV…"><CvStudio standalone/></Suspense> : uml ?
  <Suspense fallback="Cargando UML…"><UmlStudio standalone/></Suspense> : studio ?
  <Suspense fallback="Cargando editor…"><WebStudio standaloneTab/></Suspense> :
  <StrictMode>
    <ThemeProvider><AuthProvider><App /></AuthProvider></ThemeProvider>
  </StrictMode>,
);
