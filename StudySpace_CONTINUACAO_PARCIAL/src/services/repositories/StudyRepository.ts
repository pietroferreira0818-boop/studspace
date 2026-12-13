import type { CollectionName, EntityMap, Material, NewEntity } from '../../types/domain.ts';
export interface KeyValueStorage { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export interface LibraryItem { material: Material; notebookName: string; subjectName: string }
/** Contrato único: Mock e Supabase implementam o mesmo. */
export interface StudyRepository {
  list<K extends CollectionName>(c: K, where?: Partial<EntityMap[K]>): Promise<EntityMap[K][]>;
  get<K extends CollectionName>(c: K, id: string): Promise<EntityMap[K] | null>;
  create<K extends CollectionName>(c: K, data: NewEntity<K>): Promise<EntityMap[K]>;
  update<K extends CollectionName>(c: K, id: string, patch: Partial<NewEntity<K>>): Promise<EntityMap[K]>;
  remove(c: CollectionName, id: string): Promise<void>;
  library(): Promise<LibraryItem[]>;
  resetDemo(): Promise<void>;
  clearAll(): Promise<void>;
}
