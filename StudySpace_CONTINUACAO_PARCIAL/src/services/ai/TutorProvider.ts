export type TutorMode = 'professor' | 'socratic' | 'examiner' | 'summarizer';
export interface TutorContext {
  notebookName?: string; notes: string;
  topics: { title: string; card?: [string, string]; question?: string }[];
  sources: { id: string; name: string; topicTitles: string[] }[]; // só materiais MARCADOS
}
export interface TutorRequest { question: string; mode: TutorMode; context: TutorContext }
export interface TutorReply { text: string; sources: string[]; basis: 'notebook' | 'general'; simulated: boolean; topicTitle?: string }
export interface TutorProvider { reply(req: TutorRequest): Promise<TutorReply> }
