import React, { useState, useEffect } from 'react';
import { Header } from './components/layout/Header';
import { Updates } from './components/Updates';
import { Sidebar } from './components/layout/Sidebar';
import { MobileNav } from './components/layout/MobileNav';
import { Footer } from './components/layout/Footer';
import { HomeView } from './components/views/HomeView';
import { CategoryView } from './components/views/CategoryView';
const ToolRunner = React.lazy(() => import('./components/tools/ToolRunner').then((module) => ({ default: module.ToolRunner })));
const MediaDownloaderView = React.lazy(() => import('./components/tools/MediaDownloaderView').then((module) => ({ default: module.MediaDownloaderView })));
const BulkImageDownloaderView = React.lazy(() => import('./components/tools/BulkImageDownloaderView').then((module) => ({ default: module.BulkImageDownloaderView })));
import { HistoryView } from './components/views/HistoryView';
import { FavoritesView } from './components/views/FavoritesView';
import { WebpageCaptureView } from './components/views/WebpageCaptureView';
import { SettingsView } from './components/views/SettingsView';
import { LegalView } from './components/views/LegalView';
import { SupportView } from './components/views/SupportView';
import { SupportPromptModal } from './components/common/SupportPromptModal';
import { FloatingSupportButton } from './components/common/FloatingSupportButton';
import { shouldShowSupportPrompt, markSupportPromptShown } from './services/supportPromptService';
import { CommandPalette } from './components/common/CommandPalette';
import { ToastContainer } from './components/common/ToastContainer';
import { toast } from './components/common/toast';
import { GlobalDropOverlay } from './components/common/GlobalDropOverlay';
import { favoritesService } from './services/favoritesService';
import { Profile } from './components/Profile';
import { trackTool } from './services/profileActivity';
import { detectFile } from './services/detectionService';
import { ToolDefinition, DetectedFileInfo } from './types';
import { getToolById } from './registry/tools';
import { AccountView, AdminView, AuthView } from './components/views/AccountViews';
import { historyService } from './services/historyService';
import { useAuth } from './auth/authContextValue';
import { AdminRoute, ProtectedRoute } from './auth/RouteGuards';
import { AppLoader } from './components/common/AppLoader';
import { FeedbackView } from './components/views/FeedbackViews';
import { ShortLinkView } from './components/views/ShortLinkView';
import { pathForView, routeFromPath, sanitizeReturnTo } from './services/appRouting';
import {
  createToolOrigin,
  directToolOrigin,
  normalizeToolOrigin,
  resolveToolBackTarget,
  searchToolOrigin,
  type ToolOrigin,
} from './services/toolOrigin';
import { ServiceStatusProvider } from './context/ServiceStatusContext';
import { ThemeAmbient } from './components/theme/ThemeAmbient';
import { ChristmasScene, ChristmasSantaFlyby, ChristmasTreeLayer } from './components/theme/ChristmasScene';
import { ChristmasSnowfall } from './components/theme/ChristmasSnowfall';
import { ChristmasCarolControl } from './components/theme/ChristmasCarolControl';

export default function App() {
  const initialRoute = routeFromPath(window.location.pathname);
  const initialTool = initialRoute.view === 'tool' && initialRoute.param ? getToolById(initialRoute.param) || null : null;
  const initialOrigin = initialTool
    ? normalizeToolOrigin(window.history.state?.toolOrigin) ?? directToolOrigin(initialTool)
    : null;
  const { user: currentUser, isLoading: authLoading, logout } = useAuth();
  const [activeView, setActiveView] = useState<string>(initialRoute.view === 'tool' && !initialTool ? 'not-found' : initialRoute.view);
  const [activeCategory, setActiveCategory] = useState<string>(initialRoute.view === 'category' ? initialRoute.param || 'all' : 'all');
  const [activeTool, setActiveTool] = useState<ToolDefinition | null>(initialTool);
  const [toolOrigin, setToolOrigin] = useState<ToolOrigin | null>(initialOrigin);
  const [shortSlug, setShortSlug] = useState(initialRoute.view === 'short-link' ? initialRoute.param || '' : '');
  const [authMode, setAuthMode] = useState<'login'|'register'>(initialRoute.authMode || 'login');
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const [activeFile, setActiveFile] = useState<File | undefined>(undefined);
  const [mediaUrl, setMediaUrl] = useState<string>('');
  const [detectedFile, setDetectedFile] = useState<DetectedFileInfo | null>(null);

  const [favorites, setFavorites] = useState<string[]>([]);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [isSupportPromptOpen, setIsSupportPromptOpen] = useState<boolean>(false);
  const [bootstrapReady, setBootstrapReady] = useState(false);
  const [progress, setProgress] = useState(12);

  useEffect(() => {
    setFavorites(favoritesService.getFavorites(currentUser?.id));
  }, [currentUser?.id]);
  const profileId = currentUser?.id;
  const trackedTool = bootstrapReady && activeView === 'tool' ? activeTool?.id : undefined;
  useEffect(() => {
    if (profileId && trackedTool) return trackTool(profileId, trackedTool);
  }, [profileId, trackedTool]);
  useEffect(() => {
    const started = Date.now();
    const interval = window.setInterval(() => setProgress((value) => Math.min(authLoading ? 82 : 96, value + Math.ceil(Math.random() * 8))), 120);
    if (!authLoading) {
      const timeout = window.setTimeout(() => { setProgress(100); window.setTimeout(() => setBootstrapReady(true), 180); }, Math.max(0, 900 - (Date.now() - started)));
      return () => { window.clearInterval(interval); window.clearTimeout(timeout); };
    }
    return () => window.clearInterval(interval);
  }, [authLoading]);
  useEffect(() => { historyService.setAuthenticated(Boolean(currentUser)); }, [currentUser]);
  // Voluntary support notice: evaluated once per session, after boot, and never
  // while the user is already on the support page.
  const supportPromptEvaluated = React.useRef(false);
  useEffect(() => {
    if (!bootstrapReady || supportPromptEvaluated.current || activeView === 'support') return;
    supportPromptEvaluated.current = true;
    if (shouldShowSupportPrompt()) {
      markSupportPromptShown();
      setIsSupportPromptOpen(true);
    }
  }, [bootstrapReady, activeView]);
  const applyRoute = React.useCallback((path: string, historyState?: unknown) => {
    const route = routeFromPath(path);
    const routeTool = route.view === 'tool' && route.param ? getToolById(route.param) || null : null;
    setActiveView(route.view === 'tool' && !routeTool ? 'not-found' : route.view);
    setAuthMode(route.authMode || 'login');
    if (route.view === 'short-link') setShortSlug(route.param || '');
    if (route.view === 'category') setActiveCategory(route.param || 'all');
    if (route.view === 'tool') {
      setActiveTool(routeTool);
      if (routeTool) {
        const stored = normalizeToolOrigin(
          (historyState as { toolOrigin?: unknown } | null | undefined)?.toolOrigin,
        );
        setToolOrigin(stored ?? directToolOrigin(routeTool));
      }
    }
  }, []);
  useEffect(() => {
    const sync = () => applyRoute(window.location.pathname, window.history.state);
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [applyRoute]);

  const handleToggleFavorite = (toolId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next=favoritesService.toggleFavorite(toolId,currentUser?.id);
    setFavorites(next);
    const isFav = next.includes(toolId);
    toast.info(isFav ? 'Añadido a favoritos' : 'Eliminado de favoritos');
  };

  const handleSelectTool = (
    tool: ToolDefinition,
    file?: File,
    requestedOrigin?: ToolOrigin,
  ) => {
    // Keep the list the tool was opened from. Opening another tool from the
    // command palette while already inside a tool reuses the original origin.
    const origin =
      requestedOrigin ??
      (activeView === 'tool' && toolOrigin
        ? toolOrigin
        : createToolOrigin(activeView, activeCategory));
    const path = pathForView('tool', tool.slug);
    const state = {
      toolOrigin: origin,
      fromToolList: origin.kind === 'direct' ? undefined : origin.view,
    };
    setToolOrigin(origin);
    setActiveTool(tool);
    setActiveFile(file);
    setActiveView('tool');
    // Replacing inside a tool keeps the originating list directly behind it,
    // so the browser Back button and our Back button agree.
    if (activeView === 'tool' || window.location.pathname === path) {
      window.history.replaceState(state, '', path);
    } else {
      window.history.pushState(state, '', path);
    }
    setIsMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToolBack = () => {
    const target = resolveToolBackTarget(toolOrigin);
    setActiveFile(undefined);
    const state = window.history.state as { fromToolList?: string } | null;
    if (state?.fromToolList) {
      // The origin entry is still the previous history entry: going back
      // restores it without adding a duplicated category entry.
      window.history.back();
      return;
    }
    // Direct deep link: replace the orphan tool entry so the origin becomes
    // the current page and the browser Back button leaves the tool.
    window.history.replaceState({}, '', target.path);
    setActiveTool(null);
    applyRoute(target.path, window.history.state);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenMediaDownloader = (url?: string) => {
    if (url) setMediaUrl(url);
    setActiveView('media-downloader');
    window.history.pushState({}, '', pathForView('media-downloader'));
    setIsMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCategory = (catId: string) => {
    setActiveCategory(catId);
    setActiveView('category');
    window.history.pushState({}, '', pathForView('category', catId));
    setIsMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGlobalDropFile = async (file: File) => {
    try {
      const info = await detectFile(file);
      setDetectedFile(info);
      setActiveView('home');
      setIsMobileMenuOpen(false);
      toast.success('Archivo detectado', `${file.name} (${info.formattedSize})`);
    } catch (err) {
      console.error(err);
    }
  };

  const handleNavigate = (view: string, param?: any) => {
    setActiveView(view);
    if (view === 'auth') setAuthMode('login');
    if (view === 'category' && param) {
      setActiveCategory(param);
    }
    if (view === 'home') {
      setActiveTool(null);
      setActiveFile(undefined);
    }
    setIsMobileMenuOpen(false);
    const path = pathForView(view, typeof param === 'string' ? param : undefined);
    if (window.location.pathname !== path) window.history.pushState({}, '', path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateInternal = (path: string) => {
    if (path === '/') { window.location.assign('/'); return; }
    applyRoute(path);
    if (window.location.pathname !== path) window.history.pushState({}, '', path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Opens the existing auth view and remembers a validated internal return
  // destination. Invalid/external targets are dropped by sanitizeReturnTo.
  const requestAuth = (target?: string) => {
    setReturnTo(sanitizeReturnTo(target));
    handleNavigate('auth');
  };

  const completeAuth = (user: { role: string }) => {
    if (returnTo) {
      const destination = returnTo;
      setReturnTo(null);
      navigateInternal(destination);
      return;
    }
    handleNavigate(user.role === 'ADMIN' ? 'admin' : 'account');
  };

  if (!bootstrapReady) return <AppLoader progress={progress} />;
  const cvOpen = activeView === 'tool' && (activeTool?.id === 'cv-studio'||activeTool?.id === 'web-studio');

  const authFallback = <AuthView initialMode="login" onAuthenticated={completeAuth} onBack={() => handleNavigate('home')} />;

  return (
    <ServiceStatusProvider>
      <ThemeAmbient />
      <ChristmasScene />
      <div className={`app-shell ${cvOpen?'h-dvh overflow-hidden':'min-h-screen'} bg-[#08090D] text-[#F5F7FA] flex flex-col selection:bg-indigo-500/30 selection:text-indigo-200`}>
        <ChristmasSantaFlyby />
        {activeView === 'home' && <ChristmasTreeLayer />}
        <ChristmasSnowfall />
        {/* Global Drag and Drop Overlay */}
        {!(activeView === 'tool' && activeTool?.id === 'archive-maker') &&
          <GlobalDropOverlay onDropFile={handleGlobalDropFile} />}

        {/* Top Header */}
        <Header
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onNavigate={handleNavigate}
        activeView={activeView}
        favoritesCount={favorites.length}
        isMobileMenuOpen={isMobileMenuOpen}
        onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        currentUser={currentUser}
        onLogout={async () => { await logout(); handleNavigate('auth'); }}
      />

      {/* Main App Body */}
      <div className={`flex-1 flex w-full ${cvOpen?'min-h-0':''}`}>
        {/* Responsive Sidebar */}
        <Sidebar
          activeView={activeView}
          activeCategory={activeCategory}
          onNavigate={handleNavigate}
          favoritesCount={favorites.length}
          isOpenMobile={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        {/* Workspace Container */}
        <main className={`relative z-10 flex-1 min-w-0 ${cvOpen?'min-h-0':'p-4 sm:p-6 lg:p-8'}`}>
          {activeView === 'home' && <div className="vx-home-actions"><a href="/" className="vx-link">← Volver a la presentación</a><Updates /></div>}
          {activeView === 'home' && (
            <HomeView
              onSelectTool={handleSelectTool}
              onSelectCategory={handleSelectCategory}
              onOpenMediaDownloader={handleOpenMediaDownloader}
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
              detectedFile={detectedFile}
              onClearDetectedFile={() => setDetectedFile(null)}
              onFileDetected={(info) => setDetectedFile(info)}
            />
          )}

          {activeView === 'category' && (
            <CategoryView
              currentCategory={activeCategory}
              onSelectCategory={setActiveCategory}
              onSelectTool={handleSelectTool}
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
              onBack={() => handleNavigate('home')}
            />
          )}

          {activeView === 'tool' && activeTool && (
            <React.Suspense fallback={<div className="p-8 text-sm text-slate-400">Cargando herramienta…</div>}><ToolRunner
              tool={activeTool}
              initialFile={activeFile}
              onRequireAuth={requestAuth}
              backLabel={resolveToolBackTarget(toolOrigin).label}
              onBack={handleToolBack}
            /></React.Suspense>
          )}

          {activeView === 'media-downloader' && (
            <React.Suspense fallback={<div className="p-8 text-sm text-slate-400">Cargando herramienta…</div>}><MediaDownloaderView
              initialUrl={mediaUrl}
              onBack={() => handleNavigate('home')}
              onRequireAuth={requestAuth}
              onOpenBulkImages={() => handleNavigate('image-downloader')}
            /></React.Suspense>
          )}

          {activeView === 'image-downloader' && (
            <React.Suspense fallback={<div className="p-8 text-sm text-slate-400">Cargando herramienta…</div>}><BulkImageDownloaderView
              onBack={() => handleNavigate('home')}
              onRequireAuth={requestAuth}
            /></React.Suspense>
          )}

          {activeView === 'webpage-capture' && (
            <WebpageCaptureView
              onBack={() => handleNavigate('home')}
              onRequireAuth={requestAuth}
            />
          )}

          {activeView === 'favorites' && (
            <FavoritesView
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
              onSelectTool={handleSelectTool}
            />
          )}

          {activeView === 'history' && (
            <HistoryView authenticated={Boolean(currentUser)} onSelectTool={handleSelectTool} onBack={() => handleNavigate('home')} />
          )}

          {activeView === 'settings' && <SettingsView onBack={() => handleNavigate('home')} />}

          {activeView === 'auth' && <AuthView initialMode={authMode} onAuthenticated={completeAuth} onBack={() => handleNavigate('home')} />}
          {activeView === 'account' && <ProtectedRoute fallback={authFallback}>{currentUser && <Profile key={currentUser.id} user={currentUser} favorites={favorites}/>}<AccountView key={currentUser?.id} onBack={() => handleNavigate('home')} /></ProtectedRoute>}
          {activeView === 'admin' && <AdminRoute fallback={<section className="mx-auto max-w-xl rounded-2xl border border-red-500/20 bg-[#101218] p-8"><h1 className="text-xl font-bold">Acceso denegado</h1><p className="mt-2 text-slate-400">Esta sección requiere una sesión administrativa.</p><button onClick={() => handleNavigate('home')} className="mt-5 min-h-11 text-indigo-400">Regresar</button></section>}><AdminView onBack={() => handleNavigate('account')} /></AdminRoute>}
          {activeView === 'complaints' && <FeedbackView kind="complaint" onBack={() => handleNavigate('home')} />}
          {activeView === 'suggestions' && <FeedbackView kind="suggestion" onBack={() => handleNavigate('home')} />}
          {activeView === 'short-link' && <ShortLinkView slug={shortSlug} onHome={() => handleNavigate('home')} />}
          {activeView === 'not-found' && <section className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-[#101218] p-8 text-center"><h1 className="text-2xl font-bold">Página no encontrada</h1><p className="mt-2 text-sm text-slate-400">La ruta solicitada no existe en VELYXORA.</p><button onClick={() => handleNavigate('home')} className="mt-6 min-h-11 rounded-xl bg-indigo-600 px-5 text-sm">Ir al inicio</button></section>}

          {activeView === 'support' && <SupportView onBack={() => handleNavigate('home')} />}

          {(activeView === 'about' || activeView === 'privacy' || activeView === 'terms') && (
            <LegalView page={activeView as any} onBack={() => handleNavigate('home')} />
          )}
        </main>
      </div>

      {!cvOpen && <Footer onNavigate={handleNavigate} />}

      {/* Mobile Bottom Navigation Bar */}
      {!cvOpen && <MobileNav
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenSearch={() => setIsCommandPaletteOpen(true)}
      />}

      {/* Command Palette Modal (Ctrl+K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onSelectTool={(tool) =>
          handleSelectTool(
            tool,
            undefined,
            activeView === 'tool' && toolOrigin
              ? toolOrigin
              : searchToolOrigin(activeView, activeCategory),
          )
        }
      />

      {/* Voluntary support: first-visit notice + persistent entry point */}
      <SupportPromptModal
        isOpen={isSupportPromptOpen}
        onClose={() => setIsSupportPromptOpen(false)}
        onSupport={() => { setIsSupportPromptOpen(false); handleNavigate('support'); }}
      />
      {!isSupportPromptOpen && activeView !== 'support' && (
        <FloatingSupportButton onClick={() => handleNavigate('support')} />
      )}

      {/* Toast Notification Container */}
      <ToastContainer />
      <ChristmasCarolControl />
    </div>
    </ServiceStatusProvider>
  );
}
