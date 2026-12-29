import { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useGame } from './game/useGame';
import { Shell } from './app/Shell';
const PlayPage = lazy(() => import('./pages/Play').then((m) => ({ default: m.PlayPage })));
const LazyLanding = lazy(() => import('./pages/Landing').then((m) => ({ default: m.LandingPage })));
const ReviewPage = lazy(() => import('./pages/Review').then((m) => ({ default: m.ReviewPage })));
const HomePage = lazy(() => import('./pages/Home').then((m) => ({ default: m.HomePage })));
const ProgressPage = lazy(() => import('./pages/Progress').then((m) => ({ default: m.ProgressPage })));
const AnalysisPage = lazy(() => import('./pages/Analysis').then((m) => ({ default: m.AnalysisPage })));
const PuzzlesPage = lazy(() => import('./pages/Puzzles').then((m) => ({ default: m.PuzzlesPage })));
const SettingsPage = lazy(() => import('./pages/Settings').then((m) => ({ default: m.SettingsPage })));
const LearnPage = lazy(() => import('./pages/Lesson').then((m) => ({ default: m.LearnPage })));
const LessonPage = lazy(() => import('./pages/Lesson').then((m) => ({ default: m.LessonPage })));
const FeedbackPage = lazy(() => import('./pages/Feedback').then((m) => ({ default: m.FeedbackPage })));
const LegalPage = lazy(() => import('./pages/Legal').then((m) => ({ default: m.LegalPage })));
import { isLegalPath } from './lib/legal';
import { Analytics } from '@vercel/analytics/react';
import { trackProductEvent } from './lib/analytics';
import { useAuth } from './lib/auth';
import { onDataChange } from './lib/scope';
import { useSettings } from './lib/settings';
import { AuthDialog } from './components/Account';
import { LogoMark } from './ui/primitives';
import { coachAIAvailable } from './coach/llm';

function useHashRoute() {
  const read = () => {
    const p = window.location.hash.replace(/^#/, '') || '/';
    return p === '/dashboard' ? '/progress' : p;
  };
  const [path, setPath] = useState(read);
  useEffect(() => {
    const on = () => setPath(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = (p: string) => {
    const destination = p.replace(/^\/review\/.+/, '/review').replace(/^\/learn\/.+/, '/learn/[lesson]');
    trackProductEvent('navigation_click', { destination });
    window.location.hash = p;
    window.scrollTo({ top: 0 });
  };
  return [path, go] as const;
}

/** `Landing` is given when main.tsx has already loaded that page, so it replaces the prerendered copy without a gap. */
export default function App({ Landing = LazyLanding }: { Landing?: React.ComponentType<{ go: (p: string) => void }> }) {
  const [path, go] = useHashRoute();
  const [settings] = useSettings();
  const [aiConfigured, setAiConfigured] = useState(false);
  useEffect(() => { void coachAIAvailable().then(setAiConfigured); }, []);
  const auth = useAuth();
  const aiAvailable = aiConfigured && !!auth.user;
  const game = useGame({ aiCoach: aiAvailable && settings.aiWording, pauseAfterMove: settings.pauseAfterMove });
  const [authDialog, setAuthDialog] = useState<null | 'signin' | 'signup' | 'new-password'>(null);
  // Re-read locally cached data (games, lessons, puzzles) whenever sign-in/sync changes it.
  const [dataVersion, setDataVersion] = useState(0);
  useEffect(() => onDataChange(() => setDataVersion((v) => v + 1)), []);
  useEffect(() => { if (auth.recovery) setAuthDialog('new-password'); }, [auth.recovery]);

  const seg = path.split('/');
  const signIn = () => setAuthDialog('signin');
  const signUp = () => setAuthDialog('signup');

  let page: React.ReactNode;
  if (path === '/' ) page = null;
  else if (isLegalPath(path)) page = <LegalPage path={path} go={go} />;
  else if (path.startsWith('/play')) page = <PlayPage game={game} aiAvailable={aiAvailable} go={go} />;
  else if (path.startsWith('/learn/')) page = <LessonPage id={seg[2]} go={go} />;
  else if (path.startsWith('/learn')) page = <LearnPage key={dataVersion} go={go} />;
  else if (path.startsWith('/puzzles')) page = <PuzzlesPage key={dataVersion} go={go} />;
  else if (path.startsWith('/analysis')) page = <AnalysisPage key={dataVersion} go={go} />;
  else if (path.startsWith('/review/')) page = <ReviewPage key={dataVersion} id={seg[2]} go={go} />;
  else if (path.startsWith('/progress')) page = <ProgressPage key={dataVersion} go={go} auth={auth} onSignUp={signUp} />;
  else if (path === '/feedback') page = <FeedbackPage go={go} />;
  else if (path.startsWith('/settings')) page = <SettingsPage auth={auth} onSignIn={signIn} />;
  else page = <HomePage key={dataVersion} go={go} auth={auth} onSignUp={signUp} />;

  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center"><LogoMark size={40} className="animate-pulse" /></div>}>
      {/* Cookieless page counts. Ids are stripped so a game's link is never recorded. */}
      <Analytics route={path.replace(/^\/review\/.+/, '/review/[id]')} path={path.replace(/^\/review\/.+/, '/review')} />
      {path === '/' ? (
        <Landing go={go} />
      ) : (
        <Shell path={path} go={go} auth={auth} onSignIn={signIn}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={seg[1]} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: settings.animations ? 0.18 : 0 }}>
              {page}
            </motion.div>
          </AnimatePresence>
        </Shell>
      )}
      <AnimatePresence>
        {authDialog && <AuthDialog initial={authDialog} onClose={() => { setAuthDialog(null); auth.endRecovery(); }} />}
      </AnimatePresence>
    </Suspense>
  );
}
