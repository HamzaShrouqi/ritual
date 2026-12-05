import { BarChart3, BookOpen, CalendarDays, Home, Settings2 } from 'lucide-react';
import { Component, type ReactNode } from 'react';
import { Calendar } from './pages/Calendar';
import { Insights } from './pages/Insights';
import { Onboarding } from './pages/Onboarding';
import { Settings } from './pages/Settings';
import { Tips } from './pages/Tips';
import { Today } from './pages/Today';
import { useTab, type Tab } from './state/nav';
import { useStore } from './state/store';
import { useReminders } from './state/useReminders';

const NAV: { id: Tab; label: string; Icon: typeof Home }[] = [
  { id: 'today', label: 'Today', Icon: Home },
  { id: 'calendar', label: 'Calendar', Icon: CalendarDays },
  { id: 'insights', label: 'Insights', Icon: BarChart3 },
  { id: 'tips', label: 'Tips', Icon: BookOpen },
  { id: 'settings', label: 'Settings', Icon: Settings2 },
];

export default function App() {
  const { state } = useStore();
  const [tab, go] = useTab();
  useReminders();

  if (!state.onboarded) return <><Onboarding /><ToastView /></>;

  const Page = { today: Today, calendar: Calendar, insights: Insights, tips: Tips, settings: Settings }[tab];

  return (
    <>
      <main className="safe-top mx-auto max-w-lg px-4 pb-32">
        <ErrorBoundary key={tab}>
          <div key={tab} className="animate-fade-in pt-2">
            <Page />
          </div>
        </ErrorBoundary>
      </main>

      <nav
        aria-label="Main"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line/60 bg-ivory/85 backdrop-blur-xl"
      >
        <ul className="mx-auto flex max-w-lg justify-around px-2 pt-2">
          {NAV.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <li key={id} className="flex-1">
                <button
                  type="button"
                  onClick={() => go(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full flex-col items-center gap-1 py-1 text-[10px] font-semibold tracking-wide transition ${active ? 'text-ink' : 'text-muted/80'}`}
                >
                  <span className={`grid h-8 w-12 place-items-center rounded-full transition ${active ? 'bg-beige' : ''}`}>
                    <Icon size={20} strokeWidth={active ? 2 : 1.6} />
                  </span>
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <ToastView />
    </>
  );
}

function ToastView() {
  const { toast, dismissToast } = useStore();
  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-[60] flex justify-center px-4" role="status" aria-live="polite">
      <div key={toast.id} className="pointer-events-auto flex max-w-md animate-fade-up items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-[14px] text-ivory shadow-lift">
        <span className="flex-1 leading-snug">{toast.text}</span>
        {toast.action && (
          <button type="button" className="shrink-0 font-semibold text-rose" onClick={() => { toast.action!.run(); dismissToast(); }}>
            {toast.action.label}
          </button>
        )}
      </div>
    </div>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error(error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card mt-10 p-6 text-center">
        <h2 className="text-[22px]">Something went wrong here</h2>
        <p className="mt-2 text-[14px] text-muted">Your data is safe. Try another tab, or reload the app.</p>
        <button type="button" className="btn-primary mt-5" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}
