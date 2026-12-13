import { useEffect, useState } from 'react';
import type { LibraryItem, StudyRepository } from '../../services/repositories/StudyRepository.ts';
import { statusLabel } from '../../services/materials.ts';

interface Props { repo: StudyRepository; ver: number; bump: () => void; open: (notebookId: string) => void; go: (p: 'nbs') => void }
const KINDS: [string, string][] = [['all', 'Todos'], ['pdf', 'PDF'], ['slides', 'Slides'], ['doc', 'Doc'], ['image', 'Imagem']];
const size = (b: number) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

export function LibraryPage({ repo, ver, bump, open, go }: Props) {
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const [selId, setSelId] = useState<string | null>(null);
  useEffect(() => { void repo.library().then(setItems); }, [ver, repo]);
  const L = items.filter((i) => (kind === 'all' || i.material.kind === kind) && (i.material.name + i.subjectName + i.notebookName).toLowerCase().includes(q.toLowerCase()));
  const sel = items.find((i) => i.material.id === selId);
  return (
    <div>
      <h1>Biblioteca</h1>
      <p className="mu mt2">Todos os materiais dos seus cadernos, sem cópias. Para enviar um arquivo, abra o caderno.</p>
      <label className="mt" style={{ display: 'block' }}>Pesquisar por arquivo, caderno ou matéria<input className="in" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="row wr mt2" role="group" aria-label="Filtrar por tipo">{KINDS.map(([k, l]) => <button key={k} className={'ch' + (kind === k ? ' on' : '')} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}</div>
      {items.length === 0 ? (
        <div className="cd mt" style={{ textAlign: 'center' }}><b>Sua biblioteca está vazia</b><p className="mu">Os arquivos enviados aos cadernos aparecem aqui.</p><button className="bt p" onClick={() => go('nbs')}>Ir para Cadernos</button></div>
      ) : (
        <div className="cd ls mt">
          {L.length === 0 && <p className="mu">Nenhum arquivo corresponde à pesquisa.</p>}
          {L.map((i) => (
            <div key={i.material.id}>
              <div style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.material.name}</b><small>{i.subjectName}, {i.notebookName}, {size(i.material.sizeBytes)}</small></div>
              <span className="ch wa">{statusLabel(i.material.status)}</span>
              <button className="bt" aria-pressed={selId === i.material.id} onClick={() => setSelId(selId === i.material.id ? null : i.material.id)}>Detalhes</button>
            </div>))}
        </div>)}
      {sel && (
        <div className="cd mt2" role="region" aria-label="Detalhes do material">
          <label>Nome<input className="in" defaultValue={sel.material.name} key={sel.material.id + sel.material.name} onBlur={(e) => { if (e.target.value.trim() && e.target.value !== sel.material.name) void repo.update('materials', sel.material.id, { name: e.target.value.trim() }).then(bump); }} /></label>
          <p className="mu mt2">Tipo: {sel.material.kind}. Caderno: {sel.notebookName}. Processamento: {statusLabel(sel.material.status)}. Usado pelo tutor: {sel.material.selected ? 'sim' : 'não'}.</p>
          <div className="row mt2"><button className="bt p" onClick={() => open(sel.material.notebookId)}>Abrir caderno</button><button className="bt" onClick={() => { void repo.remove('materials', sel.material.id).then(() => { setSelId(null); bump(); }); }}>Remover</button></div>
          <small>O conteúdo do arquivo não é exibido nesta versão: o armazenamento e a leitura reais dependem da integração futura.</small>
        </div>)}
    </div>
  );
}
