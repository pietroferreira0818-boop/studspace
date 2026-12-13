import type { Db } from '../../types/domain.ts';
export const USER_ID = 'demo-user';
const AT = '2026-12-12T12:00:00.000Z';
const b = (id: string) => ({ id, userId: USER_ID, createdAt: AT });
export const emptyDb = (): Db => ({ subjects: [], notebooks: [], topics: [], materials: [], notes: [], conversations: [], exams: [], decks: [], flashcards: [], questions: [], learningEvents: [] });

export function buildSeed(): Db {
  const db = emptyDb();
  db.subjects = [{ ...b('s-bio'), name: 'Biologia', color: '#2f5fd0' }, { ...b('s-his'), name: 'História', color: '#6d4fc2' }, { ...b('s-cal'), name: 'Cálculo', color: '#0f7c90' }];
  db.notebooks = [{ ...b('n-cel'), subjectId: 's-bio', name: 'Biologia Celular' }, { ...b('n-rev'), subjectId: 's-his', name: 'Revolução Francesa' }, { ...b('n-lim'), subjectId: 's-cal', name: 'Cálculo I: Limites' }];
  const topic = (id: string, subjectId: string, nb: string, title: string, minutes: number) =>
    ({ ...b(id), subjectId, notebookIds: [nb], title, minutes, importance: 2 as const, difficulty: 2 as const, knowledge: 0 as const, origin: 'manual' as const, reviews: [] });
  db.topics = [topic('t-org', 's-bio', 'n-cel', 'Organelas', 40), topic('t-resp', 's-bio', 'n-cel', 'Respiração celular', 45), topic('t-ant', 's-his', 'n-rev', 'Antecedentes da Revolução', 35),
    topic('t-jac', 's-his', 'n-rev', 'Fase jacobina', 40), topic('t-lim', 's-cal', 'n-lim', 'Limites', 45), topic('t-con', 's-cal', 'n-lim', 'Continuidade', 35)];
  const mat = (id: string, notebookId: string, name: string, kind: 'pdf' | 'slides' | 'doc' | 'image', kb: number, topicIds: string[]) =>
    ({ ...b(id), notebookId, name, kind, sizeBytes: kb * 1024, topicIds, status: 'demo' as const, selected: true });
  db.materials = [mat('m-1', 'n-cel', 'Cap. 3 Organelas.pdf', 'pdf', 2400, ['t-org']), mat('m-2', 'n-cel', 'Aula 05 Respiração celular.pptx', 'slides', 8100, ['t-resp']),
    mat('m-3', 'n-rev', 'Causas da Revolução.pdf', 'pdf', 1900, ['t-ant']), mat('m-4', 'n-rev', 'Mapa da França em 1789.png', 'image', 740, []), mat('m-5', 'n-lim', 'Lista de limites.pdf', 'pdf', 1200, ['t-lim'])];
  const note = (id: string, notebookId: string, content: string) => ({ ...b(id), notebookId, title: 'Anotações', content, updatedAt: AT });
  db.notes = [note('a-1', 'n-cel', 'Mitocôndria: respiração celular e ATP. Dúvida: por que a glicólise não usa oxigênio?'), note('a-2', 'n-rev', 'Três estados: clero, nobreza e povo. Revisar a fase jacobina.'), note('a-3', 'n-lim', 'Limites laterais e continuidade. Praticar lista 1.')];
  const cards: [string, string, string][] = [['t-org', 'O que a mitocôndria produz?', 'ATP, pela respiração celular.'], ['t-org', 'Função do complexo de Golgi?', 'Modificar, empacotar e enviar proteínas.'],
    ['t-resp', 'Onde ocorre a glicólise?', 'No citoplasma, sem oxigênio.'], ['t-resp', 'Onde ocorre o ciclo de Krebs?', 'Na matriz mitocondrial.'],
    ['t-ant', 'Quem formava o Terceiro Estado?', 'O povo em geral, sem privilégios.'], ['t-ant', 'Quais eram os três estados?', 'Clero, nobreza e Terceiro Estado.'],
    ['t-jac', 'Quem foi a principal liderança jacobina?', 'Robespierre.'], ['t-jac', 'O que foi o Terror?', 'Período de repressão política entre 1793 e 1794.'],
    ['t-lim', 'O que é um limite lateral?', 'Valor para o qual f(x) tende quando x se aproxima de a por um só lado.'], ['t-lim', 'Quanto vale o limite de sen(x)/x quando x tende a 0?', '1.'],
    ['t-con', 'Quando f é contínua em a?', 'Quando o limite de f(x) em a é igual a f(a).'], ['t-con', 'Cite um tipo de descontinuidade.', 'Removível, de salto ou infinita.']];
  db.decks = db.topics.map((t) => ({ ...b('d-' + t.id), topicId: t.id, name: t.title }));
  db.flashcards = cards.map(([t, front, back], i) => ({ ...b('f-' + i), deckId: 'd-' + t, topicId: t, front, back }));
  const qs: [string, string, string[], number, string][] = [['t-org', 'Qual organela produz a maior parte do ATP?', ['Ribossomo', 'Mitocôndria', 'Lisossomo'], 1, 'A mitocôndria realiza a fosforilação oxidativa.'],
    ['t-resp', 'Onde ocorre a glicólise?', ['Núcleo', 'Citoplasma', 'Matriz mitocondrial'], 1, 'No citoplasma, e não exige oxigênio.'],
    ['t-ant', 'Qual grupo formava o Terceiro Estado?', ['Clero', 'Nobreza', 'Povo em geral'], 2, 'Era a maioria da população, sem privilégios.'],
    ['t-jac', 'Quem liderou os jacobinos?', ['Napoleão', 'Robespierre', 'Luís XVI'], 1, 'Robespierre foi a principal liderança.'],
    ['t-lim', 'Quanto vale o limite de sen(x)/x em 0?', ['0', '1', 'Infinito'], 1, 'É um limite fundamental e vale 1.'],
    ['t-con', 'f é contínua em a quando...', ['só existe f(a)', 'o limite em a é igual a f(a)', 'f é derivável'], 1, 'Continuidade exige limite igual ao valor da função.']];
  db.questions = qs.map(([t, prompt, options, answer, explanation], i) => ({ ...b('q-' + i), topicId: t, prompt, options, answer, explanation }));
  return db;
}
