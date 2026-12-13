import type { Base, CollectionName, Db, EntityMap, NewEntity } from '../../types/domain.ts';
import type { KeyValueStorage, LibraryItem, StudyRepository } from './StudyRepository.ts';
import { USER_ID, buildSeed, emptyDb } from '../../data/seed/demo.ts';

export const memoryStorage = (): KeyValueStorage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
const defaultStorage = (): KeyValueStorage => (globalThis as { localStorage?: KeyValueStorage }).localStorage ?? memoryStorage();
const KEY = 'studyspace:demo:v1';
type Row = Record<string, unknown>;
const CASCADE: Partial<Record<CollectionName, [CollectionName, string][]>> = {
  subjects: [['notebooks', 'subjectId'], ['topics', 'subjectId']],
  notebooks: [['materials', 'notebookId'], ['notes', 'notebookId'], ['conversations', 'notebookId']],
  topics: [['decks', 'topicId'], ['flashcards', 'topicId'], ['questions', 'topicId'], ['learningEvents', 'topicId']],
  decks: [['flashcards', 'deckId']],
};
const REFS: [CollectionName, string, CollectionName][] = [
  ['notebooks', 'subjectId', 'subjects'], ['topics', 'subjectId', 'subjects'], ['topics', 'notebookIds', 'notebooks'], ['materials', 'notebookId', 'notebooks'],
  ['materials', 'topicIds', 'topics'], ['notes', 'notebookId', 'notebooks'], ['conversations', 'notebookId', 'notebooks'], ['exams', 'topicIds', 'topics'],
  ['decks', 'topicId', 'topics'], ['flashcards', 'deckId', 'decks'], ['flashcards', 'topicId', 'topics'], ['questions', 'topicId', 'topics'], ['learningEvents', 'topicId', 'topics'],
];

export class MockStudyRepository implements StudyRepository {
  private db: Db;
  private store: KeyValueStorage;
  constructor(store: KeyValueStorage = defaultStorage()) {
    this.store = store;
    const raw = store.getItem(KEY);
    this.db = raw ? (JSON.parse(raw) as Db) : buildSeed();
    this.save();
  }
  private save(): void { this.store.setItem(KEY, JSON.stringify(this.db)); }
  private rows(c: CollectionName): Row[] { return this.db[c] as unknown as Row[]; }

  async list<K extends CollectionName>(c: K, where: Partial<EntityMap[K]> = {}): Promise<EntityMap[K][]> {
    const w = Object.entries(where);
    return this.rows(c).filter((r) => w.every(([k, v]) => r[k] === v)).map((r) => structuredClone(r) as unknown as EntityMap[K]);
  }
  async get<K extends CollectionName>(c: K, id: string): Promise<EntityMap[K] | null> {
    const r = this.rows(c).find((x) => x.id === id);
    return r ? (structuredClone(r) as unknown as EntityMap[K]) : null;
  }
  async create<K extends CollectionName>(c: K, data: NewEntity<K>): Promise<EntityMap[K]> {
    const row = { ...data, id: crypto.randomUUID(), userId: USER_ID, createdAt: new Date().toISOString() } as unknown as Row;
    this.rows(c).push(row); this.save();
    return structuredClone(row) as unknown as EntityMap[K];
  }
  async update<K extends CollectionName>(c: K, id: string, patch: Partial<NewEntity<K>>): Promise<EntityMap[K]> {
    const r = this.rows(c).find((x) => x.id === id);
    if (!r) throw new Error(`${c}/${id} não encontrado`);
    Object.assign(r, patch); this.save();
    return structuredClone(r) as unknown as EntityMap[K];
  }
  async remove(c: CollectionName, id: string): Promise<void> { this.drop(c, id); this.save(); }
  private drop(c: CollectionName, id: string): void {
    const rows = this.rows(c), i = rows.findIndex((r) => r.id === id);
    if (i < 0) return;
    rows.splice(i, 1);
    for (const [child, fk] of CASCADE[c] ?? []) for (const r of [...this.rows(child)]) if (r[fk] === id) this.drop(child, r.id as string);
    for (const [col, field, target] of REFS) // remove vínculos em listas (ex.: assunto apagado sai de materiais e provas)
      if (target === c) for (const r of this.rows(col)) if (Array.isArray(r[field])) r[field] = (r[field] as string[]).filter((x) => x !== id);
  }
  /** Biblioteca = visão sobre os materiais; nunca uma segunda cópia. */
  async library(): Promise<LibraryItem[]> {
    return this.db.materials.map((m) => {
      const nb = this.db.notebooks.find((n) => n.id === m.notebookId), sub = this.db.subjects.find((s) => s.id === nb?.subjectId);
      return { material: structuredClone(m), notebookName: nb?.name ?? '', subjectName: sub?.name ?? '' };
    });
  }
  async resetDemo(): Promise<void> { this.db = buildSeed(); this.save(); }
  async clearAll(): Promise<void> { this.db = emptyDb(); this.save(); }
  /** Lista referências quebradas (vazia = íntegro). */
  integrity(): string[] {
    const bad: string[] = [];
    for (const [col, field, target] of REFS) {
      const ids = new Set((this.rows(target) as unknown as Base[]).map((x) => x.id));
      for (const r of this.rows(col)) {
        const v = r[field]; if (v == null) continue;
        for (const id of Array.isArray(v) ? (v as string[]) : [v as string]) if (!ids.has(id)) bad.push(`${col}.${field} -> ${id}`);
      }
    }
    return bad;
  }
}
