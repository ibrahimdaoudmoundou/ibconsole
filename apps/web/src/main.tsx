import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router';
import './styles.css';
import './lib/i18n';
import { aUneSession, startAuth } from './lib/auth';
import { SessionProvider } from './lib/session';
import { AppShell } from './layout/AppShell';
import { Splash } from './components/ui';
import { Dashboard } from './pages/Dashboard';
import { EntityList } from './pages/EntityList';
import { EntityForm } from './pages/EntityForm';
import { Team } from './pages/Team';
import { Structure } from './pages/Structure';
import { ArticleAide, Assistance } from './pages/Assistance';
import { NotFound } from './pages/NotFound';
import { customRoutes } from './custom';
import { portailRoutes } from './custom/portail';
import { publicRoutes } from './custom/public';
import { SignatureIBTech } from './components/Signature';
import { PortailShell } from './layout/PortailShell';
import { Accueil, DemandePage, DocsPage, TarifsPage, VitrineShell } from './vitrine/Vitrine';
import { SecuritePage } from './vitrine/Securite';
import { useSession } from './lib/session';
import { spec } from '@ibconsole/shared';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

const routeurPersonnel = () => createBrowserRouter([
  {
    element: <AppShell />,
    // Les routes du produit passent devant : à chemin égal, elles remplacent la page par défaut (ex. l'accueil).
    children: [
      ...customRoutes,
      { index: true, element: <Dashboard /> },
      { path: 'equipe', element: <Team /> },
      { path: 'structure', element: <Structure /> },
      { path: 'assistance', element: <Assistance /> },
      { path: 'assistance/:id', element: <Assistance /> },
      { path: 'assistance/aide/:article', element: <ArticleAide /> },
      { path: 'e/:entity', element: <EntityList /> },
      { path: 'e/:entity/nouveau', element: <EntityForm /> },
      { path: 'e/:entity/:id', element: <EntityForm /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

// Espace externe (parents, clients…) : interface et routes séparées
const routeurPortail = () => createBrowserRouter([
  { element: <PortailShell />, children: [...portailRoutes, { path: '*', element: <NotFound /> }] },
]);

let routeur: ReturnType<typeof createBrowserRouter> | null = null;
function Routeur() {
  const { org } = useSession();
  const portail = !!org && (spec.portail?.roles ?? []).includes(org.role);
  routeur ??= portail ? routeurPortail() : routeurPersonnel();
  return <RouterProvider router={routeur} />;
}

const root = createRoot(document.getElementById('root')!);

// Vitrine publique (présentation, tarifs, documentation, demande) : sans connexion.
// La racine l'affiche aux visiteurs qui ne se sont jamais connectés sur cet appareil ;
// « Se connecter » (/?connexion=1) et le retour d'IBKeys (#state=…) ouvrent l'application.
const chemin = window.location.pathname;
// L'essai passe toujours par la demande validée par IBTech (liens des vitrines et des applications : /essai?produit=…)
const versEssai = chemin === '/essai';
if (versEssai) window.location.replace(`/p/essai${window.location.search}`);
const PAGES_VITRINE = ['/decouvrir', '/tarifs', '/securite', '/docs', '/demande'];
const pageVitrine = PAGES_VITRINE.some((p) => chemin === p || chemin.startsWith(`${p}/`));
const retourIbkeys = /[#&?](state|code|error)=/.test(window.location.hash + window.location.search);
const vitrineALaRacine = chemin === '/' && !aUneSession() && !new URLSearchParams(window.location.search).has('connexion') && !retourIbkeys;

const routeurVitrine = () => createBrowserRouter([
  // Pages publiques propres au produit (/p/…) : signature IBTech en bas
  { element: <><Outlet /><SignatureIBTech /></>, children: publicRoutes },
  {
    element: <VitrineShell />,
    children: [
      { index: true, element: <Accueil /> },
      { path: 'decouvrir', element: <Accueil /> },
      { path: 'tarifs', element: <TarifsPage /> },
      { path: 'securite', element: <SecuritePage /> },
      { path: 'docs', element: <DocsPage /> },
      { path: 'docs/:page', element: <DocsPage /> },
      { path: 'demande', element: <DemandePage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

if (versEssai) {
  root.render(<Splash />);
} else if (chemin.startsWith('/p/') || pageVitrine || vitrineALaRacine) {
  root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={routeurVitrine()} />
      </QueryClientProvider>
    </StrictMode>,
  );
} else {
root.render(<Splash />);

startAuth()
  .then(() =>
    root.render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <SessionProvider fallback={<Splash />}>
            <Routeur />
          </SessionProvider>
        </QueryClientProvider>
      </StrictMode>,
    ),
  )
  .catch(() => root.render(<Splash error />));
}
