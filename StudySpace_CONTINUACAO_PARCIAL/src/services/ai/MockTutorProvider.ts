import type { TutorProvider, TutorReply, TutorRequest } from './TutorProvider.ts';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const TAG = '[Resposta simulada] ';

/** Respostas demonstrativas: variam com pergunta, modo e contexto. Nenhum arquivo é lido. */
export class MockTutorProvider implements TutorProvider {
  async reply({ question, mode, context }: TutorRequest): Promise<TutorReply> {
    const q = norm(question);
    const match = context.topics.find((t) => norm(t.title).split(/\s+/).some((w) => w.length > 3 && q.includes(w)));
    const topic = match ?? (context.topics.length ? context.topics[hash(question) % context.topics.length] : undefined);
    const related = context.sources.filter((s) => topic && s.topicTitles.includes(topic.title));
    const sources = (related.length ? related : context.sources).slice(0, 2).map((s) => s.name);
    const basis = context.sources.length || context.notes.trim() ? 'notebook' : 'general';
    const name = topic?.title ?? question.slice(0, 40);
    const note = context.notes.split('\n').find((l) => l.trim());
    let body: string;
    if (mode === 'socratic') body = `Antes de eu responder: o que você já sabe sobre “${name}”? ${topic?.card ? `Tente explicar com suas palavras: ${topic.card[0]}` : 'Qual parte ainda está confusa?'}`;
    else if (mode === 'examiner') body = `Questão sobre “${name}”: ${topic?.question ?? `explique ${name} com um exemplo.`} Responda em uma frase e eu corrijo em seguida.`;
    else if (mode === 'summarizer') {
      const pts = context.topics.slice(0, 3).map((t) => `• ${t.title}${t.card ? `: ${t.card[1]}` : ''}`);
      body = `Resumo (${context.notebookName ?? 'todos os cadernos'}):\n${pts.join('\n') || '• Ainda não há assuntos cadastrados.'}`;
    } else body = `Explicação sobre “${name}”. ${topic?.card ? `Ponto-chave: ${topic.card[0]} ${topic.card[1]} ` : ''}${note ? `Nas suas anotações: “${note.slice(0, 140)}”.` : 'Seu caderno não tem anotações sobre isso; esta é uma explicação de conhecimento geral simulado.'}`;
    const foot = sources.length ? `\n\nFontes citadas de forma demonstrativa: os arquivos NÃO foram lidos.` : basis === 'general' ? `\n\nSem fontes marcadas: conhecimento geral simulado.` : '';
    return { text: TAG + body + foot, sources, basis, simulated: true, topicTitle: topic?.title };
  }
}
