import { useEffect, useState } from 'react';
import type { StudyRepository } from '../../services/repositories/StudyRepository.ts';
import type { TutorProvider } from '../../services/ai/TutorProvider.ts';
import type { Material, Notebook, Note, Subject } from '../../types/domain.ts';
import { UPLOAD_NOTICE, registerUpload, statusLabel } from '../../services/materials.ts';
import { TutorChat } from '../tutor/TutorChat.tsx';

interface Props { repo: StudyRepository; provider: TutorProvider; ver: number; bump: () => void; openId: string | null; setOpenId: (id: string | null) => void }
type Tab = 'src' | 'notes' | 'tutor';

export function NotebooksPage(p: Props) {
  const { repo, ver, bump, openId, setOpenId } = p;
  const [subs, setSubs] = useState<Subject[]>([]);
  const [nbs, setNbs] = useState<Notebook[]>([]);
  const [mats, setMats] = useState<Material[]>([]);
  const [note, setNote] = useState<Note | null>(null);
  const [tab, setTab] = useState<Tab>('src');
  const [form, setForm] = useState({ name: '', subject: '' });
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    void (async () => {
      setSubs(await repo.list('subjects')); setNbs(await repo.list('notebooks'));
      if (openId) { setMats(await repo.list('materials', { notebookId: openId })); setNote((await repo.list('notes', { notebookId: openId }))[0] ?? null); }
    })();
  }, [ver, openId, repo]);

  const create = async () => {
    if (!form.name.trim() || !form.subject.trim()) { setMsg('Informe o nome do caderno e a matéria.'); return; }
    const sub = subs.find((s) => s.name.toLowerCase() === form.subject.trim().toLowerCase()) ?? (await repo.create('subjects', { name: form.subject.trim(), color: ['#2f5fd0', '#0f7c90', '#6d4fc2', '#1d8a62', '#b7791f', '#b83b6a'][subs.length % 6] }));
    const nb = await repo.create('notebooks', { subjectId: sub.id, name: form.name.trim() });
    setForm({ name: '', subject: '' }); setMsg(''); bump(); setOpenId(nb.id);
  };

  const nb = nbs.find((n) => n.id === openId);
  if (!nb) {
    const list = nbs.filter((n) => n.name.toLowerCase().includes(q.toLowerCase()));
    return (
      <div>
        <h1>Meus cadernos</h1>
        <div className="cd mt">
          <h2>Novo caderno</h2>
          <div className="row wr mt2">
            <label style={{ flex: 2, minWidth: 160 }}>Nome<input className="in" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label style={{ flex: 1, minWidth: 140 }}>Matéria (qualquer uma)<input className="in" list="subs" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
            <datalist id="subs">{subs.map((s) => <option key={s.id} value={s.name} />)}</datalist>
            <button className="bt p" onClick={() => void create()}>Criar caderno</button>
          </div>
          {msg && <p role="alert" style={{ color: 'var(--bad)' }}>{msg}</p>}
        </div>
        <label className="mt" style={{ display: 'block' }}>Pesquisar cadernos<input className="in" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        {nbs.length === 0 && <div className="cd mt" style={{ textAlign: 'center' }}><b>Nenhum caderno ainda</b><p className="mu">Crie o primeiro acima. Você também pode montar um plano sem cadernos.</p></div>}
        <div className="g g3 mt">
          {list.map((n) => {
            const s = subs.find((x) => x.id === n.subjectId);
            return <button key={n.id} className="cd nbc" onClick={() => { setTab('src'); setOpenId(n.id); }}><div className="cv" style={{ background: s?.color }}><span className="ch">{s?.name}</span></div><b>{n.name}</b></button>;
          })}
        </div>
      </div>
    );
  }
  const saveNote = async (content: string) => { if (note) await repo.update('notes', note.id, { content, updatedAt: new Date().toISOString() }); else await repo.create('notes', { notebookId: nb.id, title: 'Anotações', content, updatedAt: new Date().toISOString() }); bump(); };
  return (
    <div>
      <div className="row"><button className="bt" onClick={() => setOpenId(null)}>← Cadernos</button><span className="ch">{subs.find((s) => s.id === nb.subjectId)?.name}</span></div>
      <input className="tt mt2" aria-label="Título do caderno" defaultValue={nb.name} key={nb.id + nb.name} onBlur={(e) => { if (e.target.value.trim() && e.target.value !== nb.name) void repo.update('notebooks', nb.id, { name: e.target.value.trim() }).then(bump); }} />
      <div className="seg mt2" role="tablist">{([['src', 'Fontes'], ['notes', 'Anotações'], ['tutor', 'Tutor IA']] as [Tab, string][]).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      <div className="mt2">
        {tab === 'src' && (
          <div className="cd">
            <label className="bt p" style={{ cursor: 'pointer' }}>Enviar arquivo<input type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void registerUpload(repo, nb.id, { name: f.name, size: f.size }).then(() => { setMsg(UPLOAD_NOTICE); bump(); }); e.target.value = ''; }} /></label>
            {msg && <div className="ex" role="status">{msg}</div>}
            {mats.length === 0 && <p className="mu mt2">Nenhuma fonte neste caderno. Envie um arquivo para começar.</p>}
            {mats.map((m) => (
              <div className="src mt2" key={m.id}>
                <input type="checkbox" checked={m.selected} aria-label={'Usar ' + m.name} onChange={() => void repo.update('materials', m.id, { selected: !m.selected }).then(bump)} />
                <span title={m.name}>{m.name}</span><span className="ch wa">{statusLabel(m.status)}</span>
                <button className="bt" aria-label={'Remover ' + m.name} onClick={() => void repo.remove('materials', m.id).then(bump)}>Remover</button>
              </div>))}
            <small>O tutor só cita as fontes marcadas.</small>
          </div>)}
        {tab === 'notes' && <div className="cd"><label>Minhas anotações<textarea className="nt in" style={{ minHeight: 260 }} defaultValue={note?.content ?? ''} key={note?.id ?? 'new'} onBlur={(e) => { if (e.target.value !== (note?.content ?? '')) void saveNote(e.target.value); }} /></label><small>Salvo ao sair do campo.</small></div>}
        {tab === 'tutor' && <TutorChat repo={repo} provider={p.provider} notebookId={nb.id} ver={ver} bump={bump} />}
      </div>
    </div>
  );
}
