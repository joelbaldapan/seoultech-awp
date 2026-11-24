import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { cardsApi } from '../api/cards';

interface DueCountState {
  due: number | undefined;
  total: number | undefined;
  refresh(): void;
}

const DueCountContext = createContext<DueCountState>({ due: undefined, total: undefined, refresh: () => {} });

export function DueCountProvider({ children }: { children: ReactNode }) {
  const [counts, setCounts] = useState<{ due: number; total: number }>();
  const { pathname } = useLocation();

  const refresh = useCallback(() => {
    cardsApi.summary().then(setCounts).catch(() => setCounts(undefined));
  }, []);

  useEffect(refresh, [refresh, pathname]);

  const value = useMemo(() => ({ due: counts?.due, total: counts?.total, refresh }), [counts, refresh]);
  return <DueCountContext.Provider value={value}>{children}</DueCountContext.Provider>;
}

export const useDueCount = () => useContext(DueCountContext);
