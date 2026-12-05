import { useCallback, useEffect, useState } from 'react';

export type Tab = 'today' | 'calendar' | 'insights' | 'tips' | 'settings';
const TABS: Tab[] = ['today', 'calendar', 'insights', 'tips', 'settings'];

const read = (): Tab => {
  const t = window.location.hash.replace('#/', '') as Tab;
  return TABS.includes(t) ? t : 'today';
};

/** Tab navigation stored in the URL hash, so a refresh stays on the same page. */
export function useTab(): [Tab, (t: Tab) => void] {
  const [tab, setTab] = useState<Tab>(read);
  useEffect(() => {
    const on = () => setTab(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((t: Tab) => {
    if (t !== read()) window.location.hash = `#/${t}`;
    setTab(t);
    window.scrollTo({ top: 0 });
  }, []);
  return [tab, go];
}

export const go = (t: Tab) => {
  window.location.hash = `#/${t}`;
  window.scrollTo({ top: 0 });
};
