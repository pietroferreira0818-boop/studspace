import type { TutorProvider, TutorReply, TutorRequest } from './TutorProvider.ts';

export class GeminiTutorProvider implements TutorProvider {
  async reply(req: TutorRequest): Promise<TutorReply> {
    const basis = req.context.notes.trim() ? 'notebook' : 'general';
    let text: string;
    try {
      const r = await fetch('/api/ai/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(req) });
      const d = (await r.json()) as { text?: string; error?: string };
      text = r.ok && d.text ? d.text : `Não foi possível responder: ${d.error ?? 'erro no servidor'}`;
    } catch { text = 'Não foi possível falar com o servidor de IA. Tente novamente.'; }
    return { text, sources: [], basis, simulated: false };
  }
}
