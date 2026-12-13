import test from 'node:test';
import assert from 'node:assert/strict';
import { MockStudyRepository, memoryStorage } from '../../src/services/repositories/MockStudyRepository.ts';
import { StudyService } from '../../src/services/studyService.ts';

let day = '2026-12-14';
const AV = { 0: 60, 1: 60, 2: 60, 3: 60, 4: 60, 5: 60, 6: 60 };
const mk = () => { day = '2026-12-14'; const repo = new MockStudyRepository(memoryStorage()); return { repo, svc: new StudyService(repo, () => day) }; };

test('cartões vêm de todos os assuntos; reagendamento real: não sabia volta amanhã, sabia em 3 dias', async () => {
  const { svc } = mk(), all = await svc.dueCards();
  assert.equal(all.length, 12); assert.ok(new Set(all.map((c) => c.card.topicId)).size === 6);
  await svc.answerCard('f-0', false); await svc.answerCard('f-1', true);
  assert.ok(!(await svc.dueCards()).some((c) => c.card.id === 'f-0' || c.card.id === 'f-1'));
  day = '2026-12-15'; const d1 = (await svc.dueCards()).map((c) => c.card.id);
  assert.ok(d1.includes('f-0') && !d1.includes('f-1'));
  day = '2026-12-17'; assert.ok((await svc.dueCards()).some((c) => c.card.id === 'f-1'));
});
test('respostas de flashcard viram eventos e entram no progresso do assunto correto', async () => {
  const { svc, repo } = mk(); await svc.answerCard('f-8', true);
  const ev = await repo.list('learningEvents', { kind: 'flashcard' });
  assert.equal(ev.length, 1); assert.equal(ev[0].topicId, 't-lim'); assert.equal(ev[0].refId, 'f-8'); assert.equal((await svc.progress()).flashcardsReviewed, 1);
});
test('desempenho em flashcards atualiza o conhecimento do assunto', async () => {
  const { svc, repo } = mk();
  for (const id of ['f-8', 'f-9', 'f-8']) await svc.answerCard(id, true);
  assert.equal((await repo.get('topics', 't-lim'))?.knowledge, 2);
  for (const id of ['f-10', 'f-11', 'f-10']) await svc.answerCard(id, false);
  assert.equal((await repo.get('topics', 't-con'))?.knowledge, 0);
});
test('erros repetidos no simulado marcam o assunto para reforço e elevam sua prioridade no plano', async () => {
  const { svc } = mk();
  await svc.recordQuiz('t-org', [{ questionId: 'q-0', choice: 0 }]); await svc.recordQuiz('t-org', [{ questionId: 'q-0', choice: 0 }]);
  await svc.recordQuiz('t-resp', [{ questionId: 'q-1', choice: 1 }]);
  const p = await svc.progress();
  assert.ok(p.needsWork.some((x) => x.topicId === 't-org')); assert.ok(!p.mastered.some((x) => x.topicId === 't-org'));
  const ex = await svc.createExam('Prova', '2026-12-28', ['t-resp', 't-org'], AV), plan = await svc.plan(ex.id);
  const dt = (id: string) => plan.result.activities.find((a) => a.key === 'n:' + id)?.date ?? '';
  assert.ok(dt('t-org') < dt('t-resp'));
});
test('progresso sem eventos está vazio', async () => {
  const { svc } = mk(); const p = await svc.progress(); assert.equal(p.events, 0); assert.equal(p.mastered.length + p.needsWork.length, 0);
});
