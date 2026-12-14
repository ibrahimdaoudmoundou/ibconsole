import { createContext, useContext, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, currentOrg, setCurrentOrg, type Me, type Organisation } from './api';

interface Session {
  me: Me;
  org: Organisation | undefined;
  switchOrg: (slug: string) => void;
}

const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/me'), staleTime: 60_000 });
  if (!me) return <>{fallback}</>;
  let org = me.organisations.find((o) => o.slug === currentOrg());
  if (!org && me.organisations[0]) {
    org = me.organisations[0];
    setCurrentOrg(org.slug);
  }
  const switchOrg = (slug: string) => {
    setCurrentOrg(slug);
    window.location.assign('/');
  };
  return <Ctx.Provider value={{ me, org, switchOrg }}>{children}</Ctx.Provider>;
}

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession hors SessionProvider');
  return s;
}
