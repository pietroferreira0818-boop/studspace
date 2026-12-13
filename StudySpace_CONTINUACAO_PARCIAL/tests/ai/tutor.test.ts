import test from 'node:test';
import assert from 'node:assert/strict';
import { MockStudyRepository, memoryStorage } from '../../src/services/repositories/MockStudyRepository.ts';
import { MockTutorProvider } from '../../src/services/ai/MockTutorProvider.ts';
import { askTutor } from '../../src/features/tutor/askTutor.ts';
import { registerUpload } from '../../src/services/materials.ts';
import type { TutorMode } from '../../src/services/ai/TutorProvider.ts';

const mk = () => ({ repo: new MockStudyRepository(memoryStorage()), ai: new MockTutorProvider() });
const last = (c: { messages: { text: string; sources: string[] }[] }) => c.messages[c.messages.length - 1];

test('os quatro modos se comportam de forma distinta e se identificam como simulados', async () => {
  const { repo, ai } = mk(), modes: TutorMode[] = ['professor', 'socratic', 'examiner', 'summarizer'], texts: string[] = [];
  for (const mode of modes) { const m = last(await askTutor(repo, ai, { notebookId: 'n-cel', mode, question: 'Explique as organelas' })); texts.push(m.text); assert.ok(m.text.startsWith('[Resposta simulada]')); }
  assert.equal(new Set(texts).size, 4);
});
test('perguntas diferentes geram respostas diferentes', async () => {
  const { repo, ai } = mk();
  const a = last(await askTutor(repo, ai, { notebookId: 'n-cel', mode: 'professor', question: 'Explique as organelas' })).text;
  const b = last(await askTutor(repo, ai, { notebookId: 'n-cel', mode: 'professor', question: 'Explique a respiração celular' })).text;
  assert.notEqual(a, b);
});
test('só fontes marcadas do caderno aberto são citadas', async () => {
  const { repo, ai } = mk();
  let s = last(await askTutor(repo, ai, { notebookId: 'n-cel', mode: 'professor', question: 'Explique as organelas' })).sources;
  assert.ok(s.includes('Cap. 3 Organelas.pdf')); assert.ok(s.every((n) => !n.includes('Revolução') && !n.includes('limites')));
  await repo.update('materials', 'm-1', { selected: false });
  s = last(await askTutor(repo, ai, { notebookId: 'n-cel', mode: 'professor', question: 'Explique as organelas' })).sources;
  assert.ok(!s.includes('Cap. 3 Organelas.pdf'));
});
test('contexto isolado por caderno e conversas persistentes', async () => {
  const { repo, ai } = mk();
  const c1 = await askTutor(repo, ai, { notebookId: 'n-cel', mode: 'professor', question: 'Explique as organelas' });
  assert.ok(last(c1).text.includes('Mitocôndria')); assert.equal(c1.messages.length, 2);
  const c2 = await askTutor(repo, ai, { notebookId: 'n-cel', mode: 'socratic', question: 'E a respiração?' });
  assert.equal(c2.id, c1.id); assert.equal(c2.messages.length, 4);
  const r = await askTutor(repo, ai, { notebookId: 'n-rev', mode: 'professor', question: 'Explique os antecedentes' });
  assert.notEqual(r.id, c1.id); assert.ok(!last(r).text.includes('Mitocôndria'));
  assert.equal((await repo.list('learningEvents', { kind: 'tutor' })).length, 3);
});
test('caderno sem notas nem fontes: informa conhecimento geral', async () => {
  const { repo, ai } = mk(), s = await repo.create('subjects', { name: 'Inglês', color: '#b83b6a' }), nb = await repo.create('notebooks', { subjectId: s.id, name: 'Vocabulário' });
  const m = last(await askTutor(repo, ai, { notebookId: nb.id, mode: 'professor', question: 'O que é present perfect?' }));
  assert.deepEqual(m.sources, []); assert.ok(m.text.includes('conhecimento geral'));
});
test('upload registra metadados, uma vez, sem fingir leitura', async () => {
  const { repo } = mk(), before = (await repo.library()).length, m = await registerUpload(repo, 'n-lim', { name: 'Nova aula.PPTX', size: 2048 });
  const hits = (await repo.library()).filter((x) => x.material.id === m.id);
  assert.equal(m.kind, 'slides'); assert.equal(m.status, 'unprocessed'); assert.equal(hits.length, 1); assert.equal((await repo.library()).length, before + 1);
});
