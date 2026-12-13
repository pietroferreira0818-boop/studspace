import { addDays, buildPlan, completeReview as engineReview, indicators, stampPlanned } from '../features/planner/engine.ts';
import type { PlanState, Topic } from '../features/planner/engine.ts';
import type { StudyRepository } from './repositories/StudyRepository.ts';
import type { Exam, TopicRec } from '../types/domain.ts';

export const todayISO = (): string => new Date().toISOString().slice(0, 10);
const toEngine = (t: TopicRec, subject: string): Topic => ({
  id: t.id, subject, title: t.title, minutes: t.minutes, importance: t.importance, difficulty: t.difficulty,
  knowledge: t.knowledge, origin: t.origin, plannedOn: t.plannedOn, doneOn: t.doneOn, reviews: t.reviews,
});

const knowledgeFrom = (r: number): 0 | 1 | 2 => (r >= 0.8 ? 2 : r >= 0.5 ? 1 : 0);

/** Camada que conecta planejador, repositório e registro de eventos de aprendizagem. */
export class StudyService {
  private repo: StudyRepository;
  private today: () => string;
  constructor(repo: StudyRepository, today: () => string = todayISO) { this.repo = repo; this.today = today; }

  private event(topicId: string, kind: 'study' | 'review' | 'flashcard' | 'quiz', minutes: number, correct?: boolean, refId?: string) {
    return this.repo.create('learningEvents', { topicId, kind, minutes, correct, refId, at: `${this.today()}T12:00:00.000Z` });
  }
  createExam(name: string, examDate: string, topicIds: string[], availability: Record<number, number>): Promise<Exam> {
    return this.repo.create('exams', { name, examDate, topicIds, availability, status: 'active' });
  }
  async plan(examId: string) {
    const exam = await this.repo.get('exams', examId);
    if (!exam) throw new Error('Prova não encontrada.');
    const subjects = await this.repo.list('subjects');
    const recs = (await this.repo.list('topics')).filter((t) => exam.topicIds.includes(t.id));
    const doneMinutes: Record<string, number> = {};
    for (const e of await this.repo.list('learningEvents'))
      if (e.kind === 'study' || e.kind === 'review') doneMinutes[e.at.slice(0, 10)] = (doneMinutes[e.at.slice(0, 10)] ?? 0) + e.minutes;
    let state: PlanState = {
      examDate: exam.examDate, availability: exam.availability, doneMinutes,
      topics: recs.map((t) => toEngine(t, subjects.find((s) => s.id === t.subjectId)?.name ?? '')),
    };
    const result = buildPlan(state, this.today());
    state = stampPlanned(state, result);
    for (const t of state.topics) if (recs.find((r) => r.id === t.id)?.plannedOn !== t.plannedOn) await this.repo.update('topics', t.id, { plannedOn: t.plannedOn });
    return { exam, state, result, indicators: indicators(state, this.today(), result) };
  }
  async completeTopic(topicId: string): Promise<void> {
    const t = await this.repo.get('topics', topicId);
    if (!t || t.doneOn) return;
    await this.repo.update('topics', topicId, { doneOn: this.today() });
    await this.event(topicId, 'study', t.minutes);
  }
  async completeReview(topicId: string, result: 'good' | 'bad'): Promise<void> {
    const t = await this.repo.get('topics', topicId);
    if (!t) throw new Error('Assunto não encontrado.');
    const upd = engineReview(toEngine(t, ''), this.today(), result); // lança se o assunto não foi concluído
    await this.repo.update('topics', topicId, { reviews: upd.reviews });
    await this.event(topicId, 'review', 15, result === 'good');
  }
  async recordFlashcards(topicId: string, results: boolean[]): Promise<void> {
    for (const r of results) await this.event(topicId, 'flashcard', 0, r);
  }
  async recordQuiz(topicId: string, answers: { questionId: string; choice: number }[]): Promise<{ correct: number; total: number }> {
    const qs = await this.repo.list('questions', { topicId });
    let correct = 0;
    for (const a of answers) {
      const q = qs.find((x) => x.id === a.questionId); if (!q) continue;
      const ok = q.answer === a.choice; if (ok) correct++;
      await this.event(topicId, 'quiz', 0, ok, q.id);
    }
    const total = answers.length;
    if (total) await this.repo.update('topics', topicId, { knowledge: knowledgeFrom(correct / total) }); // alimenta a prioridade do plano
    return { correct, total };
  }
  /** Cartões previstos para hoje (sem data de revisão ou vencidos), de qualquer assunto. */
  async dueCards(topicIds?: string[]) {
    const t = this.today(), topics = await this.repo.list('topics');
    return (await this.repo.list('flashcards')).filter((c) => (!c.dueOn || c.dueOn <= t) && (!topicIds?.length || topicIds.includes(c.topicId)))
      .map((c) => ({ card: c, topicTitle: topics.find((x) => x.id === c.topicId)?.title ?? '' }));
  }
  /** Não sabia: volta amanhã. Sabia: volta em 3 dias. Também atualiza o conhecimento do assunto (afeta a prioridade do plano). */
  async answerCard(cardId: string, known: boolean): Promise<void> {
    const c = await this.repo.get('flashcards', cardId);
    if (!c) throw new Error('Cartão não encontrado.');
    await this.event(c.topicId, 'flashcard', 0, known, cardId);
    await this.repo.update('flashcards', cardId, { dueOn: addDays(this.today(), known ? 3 : 1) });
    const recent = (await this.repo.list('learningEvents', { topicId: c.topicId, kind: 'flashcard' })).slice(-10);
    if (recent.length >= 3) await this.repo.update('topics', c.topicId, { knowledge: knowledgeFrom(recent.filter((e) => e.correct).length / recent.length) });
  }
  async quizQuestions(topicIds: string[]) { return (await this.repo.list('questions')).filter((q) => topicIds.includes(q.topicId)); }
  /** Tudo derivado de eventos registrados. Sem eventos, tudo zerado. */
  async progress() {
    const ev = await this.repo.list('learningEvents'), topics = await this.repo.list('topics');
    const quiz = ev.filter((e) => e.kind === 'quiz'), acc = (xs: typeof ev) => (xs.length ? xs.filter((e) => e.correct).length / xs.length : null);
    const per = topics.map((t) => { const e = ev.filter((x) => x.topicId === t.id && x.correct !== undefined); return { topicId: t.id, title: t.title, attempts: e.length, accuracy: acc(e) }; });
    return {
      minutes: ev.reduce((n, e) => n + e.minutes, 0), flashcardsReviewed: ev.filter((e) => e.kind === 'flashcard').length,
      quizAnswered: quiz.length, quizAccuracy: acc(quiz), topics: per, events: ev.length,
      mastered: per.filter((p) => p.attempts >= 3 && (p.accuracy ?? 0) >= 0.8), needsWork: per.filter((p) => p.attempts >= 2 && (p.accuracy ?? 1) < 0.6),
    };
  }
}
export type PlanData = Awaited<ReturnType<StudyService['plan']>>;
