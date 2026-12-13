import type { StudyRepository } from '../../services/repositories/StudyRepository.ts';
import type { TutorContext, TutorMode, TutorProvider } from '../../services/ai/TutorProvider.ts';
import type { ChatMessage, Conversation } from '../../types/domain.ts';

/** Monta o contexto SÓ do caderno aberto (e só de fontes marcadas), consulta o provedor e persiste a conversa. */
export async function askTutor(repo: StudyRepository, provider: TutorProvider, a: { notebookId?: string; mode: TutorMode; question: string }): Promise<Conversation> {
  const nid = a.notebookId;
  const nb = nid ? await repo.get('notebooks', nid) : null;
  const topics = (await repo.list('topics')).filter((t) => !nid || t.notebookIds.includes(nid));
  const mats = (await repo.list('materials')).filter((m) => m.selected && (!nid || m.notebookId === nid));
  const notes = (await repo.list('notes')).filter((n) => !nid || n.notebookId === nid).map((n) => n.content).join('\n');
  const cards = await repo.list('flashcards'), qs = await repo.list('questions');
  const context: TutorContext = {
    notebookName: nb?.name, notes,
    topics: topics.map((t) => { const c = cards.find((x) => x.topicId === t.id); return { title: t.title, card: c ? [c.front, c.back] : undefined, question: qs.find((x) => x.topicId === t.id)?.prompt }; }),
    sources: mats.map((m) => ({ id: m.id, name: m.name, topicTitles: topics.filter((t) => m.topicIds.includes(t.id)).map((t) => t.title) })),
  };
  const reply = await provider.reply({ question: a.question, mode: a.mode, context });
  const at = new Date().toISOString();
  const msgs: ChatMessage[] = [{ role: 'user', text: a.question, sources: [], simulated: false, at }, { role: 'assistant', text: reply.text, sources: reply.sources, simulated: reply.simulated, at }];
  const found = (await repo.list('conversations')).find((c) => c.notebookId === nid);
  const conv = found ? await repo.update('conversations', found.id, { mode: a.mode, messages: [...found.messages, ...msgs] }) : await repo.create('conversations', { notebookId: nid, mode: a.mode, messages: msgs });
  const tp = topics.find((t) => t.title === reply.topicTitle);
  if (tp) await repo.create('learningEvents', { topicId: tp.id, kind: 'tutor', minutes: 0, at });
  return conv;
}
