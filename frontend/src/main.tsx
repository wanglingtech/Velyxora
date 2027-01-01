import {StrictMode, Suspense, lazy} from 'react';
import {createRoot} from 'react-dom/client';
const App = lazy(()=>import('./App.tsx'));
const Presentation = lazy(()=>import('./presentation/Presentation'));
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
    <Suspense fallback={<div style={{minHeight:'100dvh',background:'#030705',color:'#2ee6a6',display:'grid',placeItems:'center'}}>velyxora</div>}>
      {location.pathname==='/' ? <Presentation/> : <ThemeProvider><AuthProvider><App /></AuthProvider></ThemeProvider>}
    </Suspense>
  </StrictMode>,
);
