import { useEffect, useState } from 'react';
import type { StudyRepository } from '../../services/repositories/StudyRepository.ts';
import type { PlanData, StudyService } from '../../services/studyService.ts';
import type { TopicRec } from '../../types/domain.ts';
import { addDays } from './engine.ts';
import { ActivityList } from './ActivityList.tsx';

interface Props { svc: StudyService; repo: StudyRepository; ver: number; today: string; bump: () => void }
const DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const label = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

export function PlannerPage({ svc, repo, ver, today, bump }: Props) {
  const [data, setData] = useState<PlanData | null>(null);
  const [topics, setTopics] = useState<TopicRec[]>([]);
  const [name, setName] = useState('Minha prova');
  const [date, setDate] = useState(addDays(today, 14));
  const [avail, setAvail] = useState([0, 60, 60, 60, 60, 60, 0]);
  const [sel, setSel] = useState<string[]>([]);
  const [nt, setNt] = useState({ title: '', subject: '', minutes: 40 });
  const [err, setErr] = useState('');
  useEffect(() => {
    void (async () => {
      const ex = (await repo.list('exams', { status: 'active' }))[0];
      setData(ex ? await svc.plan(ex.id) : null); setTopics(await repo.list('topics'));
    })();
  }, [ver, repo, svc]);

  const addTopic = async () => {
    if (!nt.title.trim() || !nt.subject.trim()) { setErr('Informe o assunto e a matéria.'); return; }
    const subs = await repo.list('subjects');
    const sub = subs.find((s) => s.name.toLowerCase() === nt.subject.trim().toLowerCase()) ?? (await repo.create('subjects', { name: nt.subject.trim(), color: '#2f5fd0' }));
    const t = await repo.create('topics', { subjectId: sub.id, notebookIds: [], title: nt.title.trim(), minutes: nt.minutes, importance: 2, difficulty: 2, knowledge: 0, origin: 'manual', reviews: [] });
    setSel((s) => [...s, t.id]); setNt({ title: '', subject: nt.subject, minutes: 40 }); setErr(''); bump();
  };
  const create = async () => {
    if (date <= today) return setErr('Escolha uma data de prova futura.');
    if (!sel.length) return setErr('Escolha ao menos um assunto.');
    if (avail.every((m) => m <= 0)) return setErr('Informe o tempo disponível em ao menos um dia da semana.');
    setErr(''); await svc.createExam(name.trim() || 'Prova', date, sel, Object.fromEntries(avail.map((m, i) => [i, m]))); bump();
  };

  if (data) {
    const dates = [...new Set([today, ...data.result.activities.map((a) => a.date)])].sort().slice(0, 7);
    const i = data.indicators;
    return (
      <div>
        <h1>Plano de estudos</h1>
        <p className="mu mt2">{data.exam.name}, em {label(data.exam.examDate)}</p>
        <div className="g g4 mt">
          {([['Dias até a prova', i.daysLeft], ['Atividades concluídas', i.activitiesDonePct + '%'], ['Assuntos estudados', `${i.topicsStudied} de ${data.state.topics.length}`],
            ['Assuntos revisados', i.topicsReviewed], ['Desempenho nas revisões', i.performancePct === null ? 'sem dados' : i.performancePct + '%']] as [string, string | number][]).map(([l, v]) => (
            <div className="cd" key={l}><small>{l}</small><b style={{ display: 'block', fontSize: 20 }}>{v}</b></div>
          ))}
        </div>
        {data.result.warnings.map((w) => <div className="ex mt2" key={w}>{w}</div>)}
        {data.result.unscheduled.length > 0 && (
          <div className="cd mt2"><b>Sem espaço na agenda</b>{data.result.unscheduled.map((a) => <p key={a.key} className="mu">{data.state.topics.find((t) => t.id === a.topicId)?.title} ({a.kind === 'new' ? 'conteúdo novo' : 'revisão'})</p>)}</div>
        )}
        {dates.map((d) => <div className="cd mt2" key={d}><b>{label(d)}</b><div className="mt2"><ActivityList data={data} date={d} svc={svc} onChange={bump} /></div></div>)}
        <button className="bt mt2" onClick={() => { void repo.remove('exams', data.exam.id).then(bump); }}>Refazer plano</button>
      </div>
    );
  }
  return (
    <div style={{ maxWidth: 680, margin: '0 auto' }}>
      <h1>Monte seu plano de estudos</h1>
      <div className="cd mt">
        <label>Nome da prova<input className="in" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="mt2" style={{ display: 'block' }}>Data da prova<input className="in" type="date" value={date} min={addDays(today, 1)} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ maxWidth: 200 }} /></label>
        <h2 className="mt">Minutos disponíveis por dia</h2>
        <div className="wk mt2">{DAYS.map((d, k) => (
          <label className="wd" key={d}><small>{d}</small>
            <input className="in" type="number" min={0} max={600} step={15} value={avail[k]} aria-label={'Minutos na ' + d} onChange={(e) => setAvail((a) => a.map((m, j) => (j === k ? Math.max(0, +e.target.value || 0) : m)))} />
          </label>))}</div>
        <h2 className="mt">Assuntos da prova</h2>
        {topics.length === 0 && <p className="mu mt2">Você ainda não tem assuntos. Adicione o primeiro abaixo, sem precisar de caderno.</p>}
        {topics.map((t) => (
          <label className="pr" key={t.id}><input type="checkbox" checked={sel.includes(t.id)} onChange={() => setSel((s) => (s.includes(t.id) ? s.filter((x) => x !== t.id) : [...s, t.id]))} />
            <span style={{ flex: 1 }}>{t.title}</span><span className="ch">{t.origin === 'material' ? 'De material' : 'Inserido manualmente'}</span><span className="ch">{t.minutes} min</span></label>))}
        <div className="row wr mt2">
          <label style={{ flex: 2, minWidth: 140 }}>Novo assunto<input className="in" value={nt.title} onChange={(e) => setNt({ ...nt, title: e.target.value })} /></label>
          <label style={{ flex: 1, minWidth: 120 }}>Matéria<input className="in" value={nt.subject} onChange={(e) => setNt({ ...nt, subject: e.target.value })} /></label>
          <label style={{ width: 90 }}>Minutos<input className="in" type="number" min={10} step={5} value={nt.minutes} onChange={(e) => setNt({ ...nt, minutes: Math.max(10, +e.target.value || 10) })} /></label>
          <button className="bt" onClick={() => { void addTopic(); }}>Adicionar</button>
        </div>
        {err && <p role="alert" style={{ color: 'var(--bad)' }} className="mt2">{err}</p>}
        <div className="row mt" style={{ justifyContent: 'flex-end' }}><button className="bt p" onClick={() => { void create(); }}>Criar plano</button></div>
      </div>
    </div>
  );
}
