import test from 'node:test';
import assert from 'node:assert/strict';
import { MockStudyRepository, memoryStorage } from '../../src/services/repositories/MockStudyRepository.ts';

test('seed íntegro e com dados próprios por caderno', async () => {
  const r = new MockStudyRepository(memoryStorage()); assert.deepEqual(r.integrity(), []);
  const ms = await r.list('materials'), ns = await r.list('notes');
  assert.equal(new Set(ms.map((m) => m.name)).size, ms.length); assert.equal(new Set(ns.map((n) => n.content)).size, ns.length);
  for (const nb of await r.list('notebooks')) assert.ok((await r.list('materials', { notebookId: nb.id })).length > 0);
});
test('alterações persistem entre instâncias (mesmo armazenamento)', async () => {
  const st = memoryStorage(), a = new MockStudyRepository(st);
  const s = await a.create('subjects', { name: 'Inglês', color: '#b83b6a' }); // matéria livre, fora da lista fixa
  await a.update('notebooks', 'n-cel', { name: 'Célula e metabolismo' });
  const b = new MockStudyRepository(st);
  assert.ok((await b.list('subjects')).some((x) => x.id === s.id)); assert.equal((await b.get('notebooks', 'n-cel'))?.name, 'Célula e metabolismo');
});
test('material enviado ao caderno aparece uma única vez na Biblioteca', async () => {
  const r = new MockStudyRepository(memoryStorage()), before = (await r.library()).length;
  const m = await r.create('materials', { notebookId: 'n-lim', name: 'Aula 02 Continuidade.pptx', kind: 'slides', sizeBytes: 5000, topicIds: ['t-con'], status: 'unprocessed', selected: true });
  const lib = await r.library(), hits = lib.filter((x) => x.material.id === m.id);
  assert.equal(lib.length, before + 1); assert.equal(hits.length, 1); assert.equal(hits[0].notebookName, 'Cálculo I: Limites'); assert.equal(hits[0].material.status, 'unprocessed');
});
test('apagar caderno ou assunto remove dependentes sem deixar referências soltas', async () => {
  const r = new MockStudyRepository(memoryStorage());
  await r.remove('notebooks', 'n-rev'); assert.equal((await r.list('materials', { notebookId: 'n-rev' })).length, 0); assert.equal((await r.list('notes', { notebookId: 'n-rev' })).length, 0);
  await r.remove('topics', 't-org'); assert.equal((await r.list('flashcards', { topicId: 't-org' })).length, 0);
  assert.ok(!(await r.get('materials', 'm-1'))?.topicIds.includes('t-org')); assert.deepEqual(r.integrity(), []);
});
test('limpar deixa ambiente vazio; restaurar devolve os dados de exemplo', async () => {
  const r = new MockStudyRepository(memoryStorage());
  await r.clearAll(); assert.equal((await r.list('notebooks')).length, 0); assert.equal((await r.library()).length, 0);
  await r.resetDemo(); assert.equal((await r.list('notebooks')).length, 3);
});
test('flashcards e questões existem para todos os assuntos', async () => {
  const r = new MockStudyRepository(memoryStorage());
  for (const t of await r.list('topics')) { assert.ok((await r.list('flashcards', { topicId: t.id })).length >= 1); assert.ok((await r.list('questions', { topicId: t.id })).length >= 1); }
});
