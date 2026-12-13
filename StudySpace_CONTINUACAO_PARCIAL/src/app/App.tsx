import { useMemo, useState } from 'react';
import { BarChart3, BookOpen, CalendarDays, Home, Library, MoreHorizontal, Sparkles, Target } from 'lucide-react';
import { MockStudyRepository } from '../services/repositories/MockStudyRepository.ts';
import { StudyService, todayISO } from '../services/studyService.ts';
import { MockTutorProvider } from '../services/ai/MockTutorProvider.ts';
import { GeminiTutorProvider } from '../services/ai/GeminiTutorProvider.ts';
import { Dashboard } from '../features/dashboard/Dashboard.tsx';
import { PlannerPage } from '../features/planner/PlannerPage.tsx';
import { NotebooksPage } from '../features/notebooks/NotebooksPage.tsx';
import { LibraryPage } from '../features/library/LibraryPage.tsx';
import { TutorChat } from '../features/tutor/TutorChat.tsx';
import { PracticePage } from '../features/practice/PracticePage.tsx';
import { ProgressPage } from '../features/progress/ProgressPage.tsx';

type Page = 'home' | 'plan' | 'nbs' | 'tutor' | 'prac' | 'lib' | 'prog';
// 4º campo: item secundário (no celular vai para o menu "Mais", sem remover a funcionalidade)
const NAV: [Page, string, typeof Home, boolean][] = [['home', 'Início', Home, false], ['plan', 'Plano', CalendarDays, false], ['nbs', 'Cadernos', BookOpen, false], ['tutor', 'Tutor IA', Sparkles, false], ['prac', 'Praticar', Target, false], ['lib', 'Biblioteca', Library, true], ['prog', 'Meu progresso', BarChart3, true]];

export function App() {
  const repo = useMemo(() => new MockStudyRepository(), []);
  const svc = useMemo(() => new StudyService(repo), [repo]);
  const provider = useMemo(() => import.meta.env.VITE_AI_MODE === 'gemini' ? new GeminiTutorProvider() : new MockTutorProvider(), []);
  const [page, setPage] = useState<Page>('home');
  const [openId, setOpenId] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [ver, setVer] = useState(0);
  const bump = () => setVer((v) => v + 1);
  const go = (k: Page) => { setPage(k); setMore(false); if (k !== 'nbs') setOpenId(null); };
  const props = { svc, repo, ver, today: todayISO(), bump };
  const item = ([k, label, Icon, sec]: [Page, string, typeof Home, boolean], extra = '') => (
    <button key={k} className={'nv' + (sec && !extra ? ' sec' : '') + (page === k ? ' on' : '')} aria-current={page === k ? 'page' : undefined} onClick={() => go(k)}><Icon size={19} aria-hidden /> {label}</button>
  );
  return (
    <div className="app">
      <nav className="sb" aria-label="Principal">
        <div className="logo">StudySpace</div>
        {NAV.map((n) => item(n))}
        <button className={'nv more' + (NAV.some((n) => n[3] && n[0] === page) ? ' on' : '')} aria-expanded={more} onClick={() => setMore(!more)}><MoreHorizontal size={19} aria-hidden /> Mais</button>
        {more && <div className="morem">{NAV.filter((n) => n[3]).map((n) => item(n, 'm'))}</div>}
      </nav>
      <div className="main">
        <div className="top">
          <span className="ch wa">Modo demonstrativo: dados fictícios, salvos só neste navegador</span>
          <div className="tr">
            <button className="bt" onClick={async () => { await repo.resetDemo(); bump(); }}>Restaurar exemplos</button>
            <button className="bt" onClick={async () => { await repo.clearAll(); bump(); }}>Começar vazio</button>
          </div>
        </div>
        <div className="pg">
          {page === 'home' ? <Dashboard {...props} go={go} />
            : page === 'plan' ? <PlannerPage {...props} />
            : page === 'nbs' ? <NotebooksPage {...props} provider={provider} openId={openId} setOpenId={setOpenId} />
            : page === 'tutor' ? <div style={{ maxWidth: 760, margin: '0 auto' }}><h1>Tutor IA</h1><div className="mt"><TutorChat repo={repo} provider={provider} ver={ver} bump={bump} /></div></div>
            : page === 'prac' ? <PracticePage {...props} go={go} />
            : page === 'lib' ? <LibraryPage {...props} go={go} open={(id) => { setOpenId(id); setPage('nbs'); }} />
            : <ProgressPage {...props} go={go} />}
        </div>
      </div>
    </div>
  );
}
