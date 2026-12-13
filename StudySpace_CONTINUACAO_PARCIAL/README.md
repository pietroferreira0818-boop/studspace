# StudySpace — Etapas 0 a 4 (PARCIAL)

Este ZIP NÃO é o projeto completo do Prompt Master.

## Verificado (`npm test`, Node 22+, sem instalar nada: 35/35)
- Motor de planejamento (`src/features/planner/engine.ts`) e seus 12 cenários obrigatórios.
- Repositório mock + seed (`src/services/repositories`, `src/data/seed`) e modelo (`src/types/domain.ts`).
- Tutor mock (`src/services/ai`, `src/features/tutor/askTutor.ts`): 4 modos distintos, respostas variam com a pergunta, contexto só do caderno aberto e só de fontes marcadas, conversas persistentes, sempre identificado como simulado. Upload registra só metadados (`materials.ts`).
- Prática (`studyService.ts`): flashcards de todos os assuntos com reagendamento real (não sabia: amanhã; sabia: +3 dias), respostas viram eventos, desempenho atualiza o conhecimento do assunto e a prioridade do plano; progresso só de eventos.
- Camada integrada (`src/services/studyService.ts`): prova -> plano; concluir assunto -> evento e revisão; flashcards e simulado -> eventos; progresso derivado só de eventos.
- Typecheck estrito dos arquivos sem React (`src/services`, `src/types`, `src/data`, motor).

## Escrito, NÃO executado (precisa de `npm install`, sem rede aqui)
- Frontend Vite + React + TS: `src/app/App.tsx`, `features/dashboard`, `features/planner` (Início, Plano, Cadernos, Tutor IA, Praticar, Biblioteca e Progresso, com menu "Mais" no celular, com CSS do protótipo em `src/styles/app.css`).
  Nunca foi compilado nem aberto no navegador. Rodar: `npm install && npm run typecheck && npm run dev`. Versões em `package.json` não foram resolvidas.
- `supabase/migrations/0001_core.sql`: nunca executada em Postgres real.

## Pendente
Anexos no chat e ferramentas Anexar/Criar/Estudar do Tutor; bottom sheet no celular; onboarding "organizar meus estudos"; React Router;
`SupabaseStudyRepository`; `GeminiTutorProvider` e `/api/ai/chat` (o contrato `TutorProvider` já existe); `wrangler.jsonc`; lint; lockfile; validação responsiva e acessibilidade; checklist da auditoria.

## IA com Gemini (Cloudflare Pages)
- Testes: `npm test` (Node 22.6+). Build: `npm run build`. Deploy: `npx wrangler pages deploy`.
- Frontend: `VITE_AI_MODE=gemini` no build. O padrão é `mock`.
- Segredos do servidor: `GEMINI_API_KEY`, `GEMINI_MODEL` (`npx wrangler pages secret put NOME`).
- O endpoint exige token Supabase (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`). O login ainda não existe no frontend; para teste privado (atrás do Cloudflare Access) use `ALLOW_ANONYMOUS_AI=true`. Nunca em site público.
- `VITE_DATA_MODE=supabase` ainda não tem efeito: os dados continuam no navegador.
