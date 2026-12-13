import test from 'node:test';
import assert from 'node:assert/strict';
import { MockStudyRepository, memoryStorage } from '../../src/services/repositories/MockStudyRepository.ts';
import { StudyService } from '../../src/services/studyService.ts';

let day = '2026-12-14'; // segunda
const AV = { 0: 0, 1: 60, 2: 60, 3: 60, 4: 60, 5: 60, 6: 0 };
const ALL = ['t-org', 't-resp', 't-ant', 't-jac', 't-lim', 't-con'];
const mk = () => { const repo = new MockStudyRepository(memoryStorage()); return { repo, svc: new StudyService(repo, () => day) }; };

test('plano a partir dos assuntos do seed: espalhado e sem revisão de assunto não estudado', async () => {
  day = '2026-12-14'; const { svc } = mk(), ex = await svc.createExam('Prova', '2026-12-28', ALL, AV), p = await svc.plan(ex.id);
  assert.equal(p.result.unscheduled.length, 0); assert.equal(p.result.activities.filter((a) => a.kind === 'review').length, 0);
  assert.equal(new Set(p.result.activities.map((a) => a.date)).size, 6);
});
test('concluir assunto registra evento e agenda a revisão a partir da data real', async () => {
  day = '2026-12-14'; const { svc, repo } = mk(), ex = await svc.createExam('Prova', '2026-12-28', ALL, AV);
  await svc.completeTopic('t-org'); await svc.completeTopic('t-org'); // idempotente
  assert.equal((await repo.list('learningEvents', { kind: 'study' })).length, 1);
  day = '2026-12-15'; const p = await svc.plan(ex.id), rv = p.result.activities.find((a) => a.key.startsWith('r:t-org'));
  assert.equal(rv?.date, '2026-12-15'); assert.equal(p.indicators.topicsStudied, 1);
});
test('revisão de assunto não concluído é rejeitada', async () => {
  const { svc } = mk(); await assert.rejects(svc.completeReview('t-lim', 'good'));
});
test('progresso só existe a partir de eventos; quiz atualiza conhecimento do assunto', async () => {
  const { svc, repo } = mk(); const p0 = await svc.progress();
  assert.deepEqual([p0.minutes, p0.flashcardsReviewed, p0.quizAccuracy], [0, 0, null]);
  await svc.recordQuiz('t-org', [{ questionId: 'q-0', choice: 1 }]); await svc.recordQuiz('t-resp', [{ questionId: 'q-1', choice: 0 }]);
  await svc.recordFlashcards('t-lim', [true, false]);
  const p = await svc.progress();
  assert.equal(p.quizAccuracy, 0.5); assert.equal(p.flashcardsReviewed, 2);
  assert.equal((await repo.get('topics', 't-org'))?.knowledge, 2); assert.equal((await repo.get('topics', 't-resp'))?.knowledge, 0);
});
test('estudante sem cadernos: cria matéria e assunto manual e monta o plano', async () => {
  day = '2026-12-14'; const { svc, repo } = mk(); await repo.clearAll();
  const s = await repo.create('subjects', { name: 'Inglês', color: '#b83b6a' });
  const t = await repo.create('topics', { subjectId: s.id, notebookIds: [], title: 'Present perfect', minutes: 30, importance: 2, difficulty: 2, knowledge: 0, origin: 'manual', reviews: [] });
  const p = await svc.plan((await svc.createExam('Prova de inglês', '2026-12-24', [t.id], AV)).id);
  assert.equal(p.result.activities.length, 1); assert.equal(p.state.topics[0].origin, 'manual');
});
