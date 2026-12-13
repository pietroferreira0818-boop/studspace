import type { StudyRepository } from './repositories/StudyRepository.ts';
import type { Material } from '../types/domain.ts';

export const UPLOAD_NOTICE = 'Arquivo registrado, mas ainda não armazenado nem lido: isso depende da integração futura com Supabase e Gemini.';
const KIND: Record<string, Material['kind']> = { pdf: 'pdf', ppt: 'slides', pptx: 'slides', doc: 'doc', docx: 'doc', txt: 'doc', png: 'image', jpg: 'image', jpeg: 'image', webp: 'image' };
/** Registra só metadados. Estado: 'unprocessed' (nunca 'processed' sem leitura real). */
export function registerUpload(repo: StudyRepository, notebookId: string, f: { name: string; size: number }): Promise<Material> {
  const kind = KIND[f.name.split('.').pop()?.toLowerCase() ?? ''] ?? 'doc';
  return repo.create('materials', { notebookId, name: f.name, kind, sizeBytes: f.size, topicIds: [], status: 'unprocessed', selected: true });
}
export const statusLabel = (s: Material['status']): string => ({ demo: 'Material de exemplo', unprocessed: 'Não processado', processed: 'Processado', failed: 'Falhou' })[s];
