import type { Level, ReviewRecord } from '../features/planner/engine.ts';
export interface Base { id: string; userId: string; createdAt: string }
export interface Subject extends Base { name: string; color: string; description?: string }
export interface Notebook extends Base { subjectId: string; name: string; description?: string }
export interface TopicRec extends Base {
  subjectId: string; notebookIds: string[]; title: string; minutes: number; importance: Level; difficulty: Level;
  knowledge: 0 | 1 | 2; origin: 'manual' | 'material'; plannedOn?: string; doneOn?: string; reviews: ReviewRecord[];
}
export interface Material extends Base {
  notebookId: string; name: string; kind: 'pdf' | 'slides' | 'doc' | 'image'; sizeBytes: number; topicIds: string[];
  storagePath?: string; status: 'demo' | 'unprocessed' | 'processed' | 'failed'; selected: boolean;
}
export interface Note extends Base { notebookId: string; title: string; content: string; updatedAt: string }
export interface ChatMessage { role: 'user' | 'assistant'; text: string; sources: string[]; simulated: boolean; at: string }
export interface Conversation extends Base { notebookId?: string; mode: 'professor' | 'socratic' | 'examiner' | 'summarizer'; messages: ChatMessage[] }
export interface Exam extends Base { name: string; examDate: string; topicIds: string[]; availability: Record<number, number>; status: 'active' | 'archived' }
export interface Deck extends Base { topicId: string; name: string }
export interface Flashcard extends Base { deckId: string; topicId: string; front: string; back: string; dueOn?: string }
export interface Question extends Base { topicId: string; prompt: string; options: string[]; answer: number; explanation: string }
export interface LearningEvent extends Base { topicId: string; kind: 'study' | 'review' | 'flashcard' | 'quiz' | 'tutor'; correct?: boolean; minutes: number; at: string; refId?: string }
export interface EntityMap {
  subjects: Subject; notebooks: Notebook; topics: TopicRec; materials: Material; notes: Note; conversations: Conversation;
  exams: Exam; decks: Deck; flashcards: Flashcard; questions: Question; learningEvents: LearningEvent;
}
export type CollectionName = keyof EntityMap;
export type NewEntity<K extends CollectionName> = Omit<EntityMap[K], keyof Base>;
export type Db = { [K in CollectionName]: EntityMap[K][] };
