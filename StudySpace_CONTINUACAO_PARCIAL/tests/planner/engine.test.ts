import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, buildPlan, completeReview, completeTopic, indicators, nextReviewDue } from '../../src/features/planner/engine.ts';
import type { PlanState, PlanResult, Topic } from '../../src/features/planner/engine.ts';

const TODAY = '2026-12-14'; // segunda-feira
const T = (id: string, o: Partial<Topic> = {}): Topic => ({ id, subject: 'Bio', title: id, minutes: 45, importance: 2, difficulty: 2, knowledge: 0, origin: 'manual', reviews: [], ...o });
const all = (m: number) => ({ 0: m, 1: m, 2: m, 3: m, 4: m, 5: m, 6: m });
const S = (n: number, topics: Topic[], av: Record<number, number> = all(120)): PlanState => ({ examDate: addDays(TODAY, n), availability: av, topics });
const perDay = (r: PlanResult) => { const m: Record<string, number> = {}; r.activities.forEach((a) => (m[a.date] = (m[a.date] ?? 0) + a.minutes)); return m; };
const ids = (n: number) => Array.from({ length: n }, (_, i) => T('t' + i));

test('1. quatro assuntos em 14 dias ficam espalhados, não nos 4 primeiros dias', () => {
  const r = buildPlan(S(14, ids(4)), TODAY); const ds = r.activities.map((a) => a.date);
  assert.equal(new Set(ds).size, 4); assert.ok(Math.max(...ds.map((d) => Date.parse(d) - Date.parse(TODAY))) / 864e5 >= 7);
});
test('2. muitos assuntos e prazo curto: informa e não estoura a disponibilidade', () => {
  const r = buildPlan(S(3, ids(30), all(60)), TODAY);
  assert.ok(r.unscheduled.length > 0 && r.warnings.length === 1); Object.values(perDay(r)).forEach((v) => assert.ok(v <= 60));
});
test('3. disponibilidade em dias específicos (ter e qui)', () => {
  const r = buildPlan(S(14, ids(4), { 2: 90, 4: 90 }), TODAY);
  r.activities.forEach((a) => assert.ok([2, 4].includes(new Date(a.date + 'T12:00:00Z').getUTCDay())));
});
test('4. meta diária de 60 min respeitada', () => {
  const r = buildPlan(S(14, [...ids(6), T('rev', { doneOn: '2026-12-13' })]), TODAY);
  const r60 = buildPlan(S(14, ids(6), all(60)), TODAY); Object.values(perDay(r60)).forEach((v) => assert.ok(v <= 60)); assert.ok(r.activities.length);
});
test('5. meta diária de 120 min respeitada e tudo cabe', () => {
  const r = buildPlan(S(14, ids(10), all(120)), TODAY);
  assert.equal(r.unscheduled.length, 0); Object.values(perDay(r)).forEach((v) => assert.ok(v <= 120));
});
test('6. conclusão atrasada: revisão parte da data real, não da prevista', () => {
  const t = completeTopic(T('a', { plannedOn: TODAY }), '2026-12-19');
  assert.equal(nextReviewDue(t, '2027-01-30'), '2026-12-20');
  const r = buildPlan(S(30, [t]), '2026-12-20'); const rv = r.activities.find((a) => a.kind === 'review');
  assert.equal(rv?.date, '2026-12-20'); assert.equal(rv?.late, false);
});
test('7. revisão perdida continua visível como atrasada; resultado ruim antecipa reforço', () => {
  const r = buildPlan(S(30, [completeTopic(T('a'), '2026-12-10')]), TODAY);
  const rv = r.activities.find((a) => a.kind === 'review'); assert.equal(rv?.late, true); assert.equal(rv?.date, TODAY);
  const t = completeReview(completeTopic(T('b'), '2026-12-08'), '2026-12-10', 'bad');
  assert.equal(nextReviewDue(t, '2027-01-30'), '2026-12-11');
});
test('8. várias revisões no mesmo dia respeitam o limite e nenhuma se perde', () => {
  const ts = ids(5).map((t) => completeTopic(t, '2026-12-13'));
  const r = buildPlan(S(30, ts, all(60)), TODAY);
  assert.equal(r.activities.filter((a) => a.date === TODAY).length, 4); assert.equal(r.activities.length, 5); assert.equal(r.unscheduled.length, 0);
});
test('9. alteração da data da prova redistribui dentro da nova janela', () => {
  const r = buildPlan(S(7, ids(4)), TODAY);
  assert.equal(r.unscheduled.length, 0); r.activities.forEach((a) => assert.ok(a.date < addDays(TODAY, 7)));
  assert.ok(new Set(r.activities.map((a) => a.date)).size >= 3);
});
test('10. assunto nunca concluído não gera revisão e não aceita resultado de revisão', () => {
  const u = T('u'); const r = buildPlan(S(14, [u, completeTopic(T('d'), '2026-12-13')]), TODAY);
  assert.equal(nextReviewDue(u, addDays(TODAY, 14)), null); assert.ok(!r.activities.some((a) => a.key.startsWith('r:u')));
  assert.throws(() => completeReview(u, TODAY, 'good'));
});
test('11. prova próxima com pendências: avisa e preserva pendências', () => {
  const r = buildPlan(S(2, ids(3), all(60)), TODAY);
  assert.ok(r.unscheduled.length >= 1 && r.warnings.length === 1); Object.values(perDay(r)).forEach((v) => assert.ok(v <= 60));
});
test('12. estudante sem matérias/cadernos: plano vazio e assuntos manuais funcionam', () => {
  const e = buildPlan(S(14, []), TODAY); assert.deepEqual([e.activities, e.unscheduled, e.warnings], [[], [], []]);
  assert.equal(buildPlan(S(14, ids(2)), TODAY).activities.length, 2);
});
test('indicadores não dependem do calendário', () => {
  const s = S(14, [completeTopic(T('a'), TODAY), T('b')]); const i = indicators(s, TODAY, buildPlan(s, TODAY));
  assert.equal(i.topicsStudied, 1); assert.equal(i.daysLeft, 14); assert.equal(i.performancePct, null);
});
