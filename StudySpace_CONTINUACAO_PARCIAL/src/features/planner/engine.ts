// Motor de planejamento: funções puras, determinísticas, sem dependência de UI.
export type Level = 1 | 2 | 3;
export interface ReviewRecord { doneOn: string; result: 'good' | 'bad' }
export interface Topic {
  id: string; subject: string; title: string; minutes: number;
  importance: Level; difficulty: Level; knowledge: 0 | 1 | 2;
  origin: 'manual' | 'material'; plannedOn?: string; doneOn?: string; reviews: ReviewRecord[];
}
export interface PlanState {
  examDate: string; availability: Record<number, number>; // 0=dom..6=sáb -> minutos
  topics: Topic[]; reviewMinutes?: number; doneMinutes?: Record<string, number>;
}
export interface Activity { key: string; topicId: string; kind: 'new' | 'review'; date: string; minutes: number; late: boolean }
export interface PlanResult { activities: Activity[]; unscheduled: Activity[]; warnings: string[] }

const OFFSETS = [1, 3, 7];
export const addDays = (d: string, n: number): string => {
  const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10);
};
export const diffDays = (a: string, b: string): number => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const weekday = (d: string): number => new Date(d + 'T12:00:00Z').getUTCDay();

/** Revisão só existe depois da conclusão real; parte da data real. Resultado ruim => reforço em +1 dia. */
export function nextReviewDue(t: Topic, examDate: string): string | null {
  if (!t.doneOn) return null;
  const last = t.reviews.at(-1);
  const off = last?.result === 'bad' ? 1 : OFFSETS[Math.min(t.reviews.length, OFFSETS.length - 1)];
  const due = addDays(last ? last.doneOn : t.doneOn, off);
  return due < examDate ? due : null;
}
export const completeTopic = (t: Topic, date: string): Topic => ({ ...t, doneOn: date });
export function completeReview(t: Topic, date: string, result: 'good' | 'bad'): Topic {
  if (!t.doneOn) throw new Error('Revisão exige assunto concluído.');
  return { ...t, reviews: [...t.reviews, { doneOn: date, result }] };
}

export function buildPlan(s: PlanState, today: string): PlanResult {
  const days: string[] = [];
  for (let d = today; d < s.examDate; d = addDays(d, 1)) if ((s.availability[weekday(d)] ?? 0) > 0) days.push(d);
  const cap = new Map(days.map((d) => [d, (s.availability[weekday(d)] ?? 0) - (s.doneMinutes?.[d] ?? 0)]));
  const activities: Activity[] = [], unscheduled: Activity[] = [];
  const put = (a: Activity, order: string[]): void => {
    for (const d of order) {
      const c = cap.get(d) ?? 0;
      if (c >= a.minutes) { cap.set(d, c - a.minutes); activities.push({ ...a, date: d }); return; }
    }
    unscheduled.push(a); // nunca estoura a disponibilidade nem apaga pendência
  };
  const rm = s.reviewMinutes ?? 15;
  const reviews = s.topics.flatMap((t) => { const due = nextReviewDue(t, s.examDate); return due ? [{ t, due }] : []; })
    .sort((a, b) => a.due.localeCompare(b.due) || Number(b.t.reviews.at(-1)?.result === 'bad') - Number(a.t.reviews.at(-1)?.result === 'bad'));
  for (const { t, due } of reviews)
    put({ key: `r:${t.id}:${t.reviews.length}`, topicId: t.id, kind: 'review', date: '', minutes: rm, late: due < today }, days.filter((d) => d >= due));

  const win = days.length >= 3 ? days.slice(0, -1) : days; // reserva o último dia para revisão
  const score = (t: Topic) => t.importance * 2 + t.difficulty + (2 - t.knowledge);
  const pending = s.topics.filter((t) => !t.doneOn).sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
  pending.forEach((t, i) => {
    const pref = Math.floor((i * win.length) / pending.length); // espalha por toda a janela
    put({ key: `n:${t.id}`, topicId: t.id, kind: 'new', date: '', minutes: t.minutes, late: !!t.plannedOn && t.plannedOn < today },
      [...win.slice(pref), ...win.slice(0, pref)]);
  });
  const warnings: string[] = [];
  if (unscheduled.length)
    warnings.push(days.length ? `${unscheduled.length} atividade(s) não cabem na disponibilidade até a prova. Aumente o tempo diário, inclua mais dias ou reduza assuntos.` : 'Nenhum dia de estudo disponível antes da prova.');
  activities.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
  return { activities, unscheduled, warnings };
}
/** Reorganizar atrasos = recalcular a partir de hoje; atrasadas continuam visíveis (late) até serem concluídas. */
export const replan = buildPlan;
export const stampPlanned = (s: PlanState, r: PlanResult): PlanState => ({
  ...s, topics: s.topics.map((t) => { const a = r.activities.find((x) => x.key === 'n:' + t.id); return t.plannedOn || !a ? t : { ...t, plannedOn: a.date }; }),
});

/** Indicadores separados. O avanço do calendário NÃO entra em nenhum deles. */
export function indicators(s: PlanState, today: string, r: PlanResult) {
  const studied = s.topics.filter((t) => t.doneOn).length;
  const reviewsDone = s.topics.reduce((n, t) => n + t.reviews.length, 0);
  const good = s.topics.reduce((n, t) => n + t.reviews.filter((x) => x.result === 'good').length, 0);
  const pendingRev = [...r.activities, ...r.unscheduled].filter((a) => a.kind === 'review').length;
  const total = s.topics.length + reviewsDone + pendingRev;
  return {
    daysLeft: Math.max(0, diffDays(today, s.examDate)),
    activitiesDonePct: total ? Math.round(((studied + reviewsDone) / total) * 100) : 0,
    topicsStudied: studied, topicsReviewed: s.topics.filter((t) => t.reviews.length).length,
    performancePct: reviewsDone ? Math.round((good / reviewsDone) * 100) : null,
  };
}
