# Guia de Prompts — Google Antigravity (Planner 2027)

Ordem otimizada para máxima qualidade visual, código limpo e economia de cota.
Antes de começar, extraia esta pasta em `C:\Users\Gabriel\Documents\PESSOAL\pplanner27` e abra essa pasta no **Google Antigravity**.

---

## FASE 1 — Alinhamento, Referência Visual e Esqueleto Base
**Comando:** `/plan /grill-me`

Cole exatamente este prompt:

```text
/plan /grill-me Quero transformar o protótipo em `referencia/planner-2027-prototipo.html` e a especificação em `SPEC_PLANNER_2027.md` em um web app completo em React + TypeScript + Vite + Tailwind CSS + lucide-react + Zustand, pronto para rodar como PWA no PC e no celular (GitHub Pages).

ANTES de me fazer perguntas:
1. Leia `SPEC_PLANNER_2027.md` e `referencia/planner-2027-prototipo.html` por completo.
2. Se tiver acesso ao navegador, dê uma olhada rápida em https://planner.strapaai.com.br/?utm_source=bio&utm_medium=link APENAS como referência de acabamento visual, espaçamento, glassmorphism e microinterações — mas siga ESTRITAMENTE nossas regras:
   - ZERO finanças / dinheiro (nenhuma aba, card ou métrica financeira).
   - Substituir qualquer menção a "Claude" por "Pedir ao Gemini".
   - Usar apenas os 5 cuidados enxutos iniciais (Sono, Água, Treino, Leitura, Humor) + opção de criar novos hábitos.
   - Usar nossas 5 categorias de metas (Saúde, Carreira, Relações, Aprender, Lazer) com os dados iniciais do `SPEC_PLANNER_2027.md`.

Me entreviste apenas sobre decisões realmente abertas (ex: detalhes de PWA, biblioteca de gráficos para Sono & Humor, estrutura exata da store) e depois monte um plano focado em criar primeiro a FUNDAÇÃO (Vite + Tailwind + Design System das 6 paletas + tipos + store Zustand + shell Sidebar/BottomNav) para que na próxima etapa possamos construir as telas em paralelo com `/swarm` sem conflito de arquivos.
```

> **O que fazer aqui:** responda às perguntas rápidas do `/grill-me`, revise o plano e clique em aprovar para ele montar a fundação (`types`, `store`, `styles/themes.css`, `components/ui`, `components/layout`). Só avance para a Fase 2 quando `npm run dev` estiver abrindo o shell limpo sem erros.

---

## FASE 2 — Construção Paralela das 6 Abas + Integrações
**Comando:** `/swarm`

Cole exatamente este prompt depois que a fundação da Fase 1 estiver pronta:

```text
/swarm Com base em `SPEC_PLANNER_2027.md`, `referencia/planner-2027-prototipo.html` e na fundação já criada em `src/types/planner.ts` e `src/store/usePlannerStore.ts`, divida a implementação em 4 workers com propriedade EXCLUSIVA de pastas (sem editar os mesmos arquivos) + 1 @verifier ao final:

- Worker 1 (`src/components/hoje/`): Implementar a aba Hoje completa (Hero com navegação de data, "Como foi esse dia" para dias passados, ilustração SVG dia/noite, anéis de progresso clicáveis, barra do ano; Agenda com parser de horário, "Ficou para trás" + Trazer + Desfazer; Card de frase com Trocar; faixa das 5 categorias; e cards interativos de Sono com Dormi/Acordei +/-15min, Água com copo animado, Treino S-T-Q-Q-S-S-D, Humor direto, Leitura, Próximos passos das metas e Meus hábitos extras).

- Worker 2 (`src/components/metas/` e `src/components/semana/`): Implementar Metas 2027 (5 categorias filtráveis sem finanças, metas por passos com checklist e "+ Adicionar passo", metas por quantidade com quadradinhos e +1/Tirar, modal Nova Meta) e Semana (navegação de semanas, 4 KPIs sincronizados com a store, grid Seg-Dom destacando Hoje, modal Nova Tarefa com repetição semanal para 8 semanas).

- Worker 3 (`src/components/mes/` e `src/components/revisao/`): Implementar Mês (contador de dias bem cuidados, calendário heatmap clicável abrindo o dia na aba Hoje, matriz Mapa do mês por hábito) e Revisão do mês (navegação + "Esse mês", 3 textareas com auto-save, nota 1-10, resumo numérico do mês e gráfico combinado de Sono e Humor).

- Worker 4 (`src/components/ajustes/`, `src/components/gemini/` e `src/services/`): Implementar Do seu jeito (Vidro/Sólido, Claro/Escuro, Escurece à noite, 6 paletas, ligar/desligar hábitos, ajustar metas -/+, adicionar/remover hábitos, configuração Firebase RTDB no nó `/planner2027`, Exportar/Restaurar JSON) e o modal "Pedir ao Gemini" (interpretador local PT-BR para água, sono, treino, leitura, tarefa e tema + chamada opcional à Gemini API).

Regras para todos os workers:
- Manter 100% de fidelidade visual ao Design System (vidro com blur suave, contraste alto tanto no claro quanto no escuro, `tabular-nums`, zero `alert/confirm`).
- @verifier: após os 4 workers concluírem, conectar todas as abas no `App.tsx`, rodar `npm run build` e testes de sanidade garantindo zero erros TypeScript e sincronização completa entre abas.
```

---

## FASE 3 — Auditoria Visual e Testes Reais no Navegador
**Comando:** `/browser`

Cole este prompt quando o `/swarm` terminar:

```text
/browser Suba o app localmente (`npm run dev`), abra no navegador e faça uma auditoria visual e funcional completa em dois tamanhos de tela: Desktop (`1440x900`) e Mobile (`390x844`).

Teste na prática:
1. Navegar pelas 6 abas (Hoje, Metas 2027, Semana, Mês, Revisão do mês, Do seu jeito) verificando se todos os ícones renderizam, se o efeito de vidro e o contraste estão elegantes no modo Escuro (Vinho) e no modo Claro (Amanhecer), e se há zero scroll horizontal no mobile.
2. Em Hoje: ajustar Sono (+/-15min), beber água (+250ml e +500ml conferindo a animação do copo), marcar Treino e um dia na barra S-T-Q-Q-S-S-D, escolher Humor, adicionar tarefa com horário ("15h orçamento") e trazer tarefa atrasada + Desfazer.
3. Confirmar que tudo refletiu automaticamente em Semana, Mês e Revisão do mês.
4. Testar o modal "Pedir ao Gemini" com "Bebi 500ml de água" e "Tema Maré", recarregar a página (F5) e confirmar persistência.
5. Corrigir qualquer bug visual, desalinhamento, corte de texto ou erro de console encontrado e confirmar o build limpo (`npm run build`).
```

---

## FASE 4 (Opcional) — Publicar como PWA no GitHub Pages

```text
Configure o `vite.config.ts` com `base: './'`, adicione manifest PWA com ícone minimalista "27" e gere um passo a passo curto para eu subir no meu GitHub Pages e instalar no celular igual ao meu Cérebro Dois.
```
