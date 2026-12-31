# SPEC — Planner 2027 (Gabriel)

Documento de referência técnica, funcional e de design para construção do **Planner 2027** no **Google Antigravity**.

> **Regra nº 1 (Inequívoca):** NÃO incluir nenhuma aba, card, gráfico ou métrica de **finanças/dinheiro** (o controle financeiro é feito em outro sistema).
> **Regra nº 2:** Toda menção a assistente integrado deve ser **"Pedir ao Gemini"** (nunca "Claude").

---

## 1. Stack Recomendada & Arquitetura

- **Framework:** React 18+ com TypeScript e Vite.
- **Estilo:** Tailwind CSS + CSS Custom Properties (`data-style`, `data-tone`, `data-palette` no `<html>` ou `<body>`).
- **Ícones:** `lucide-react` (bundle local — zero dependência de CDN externo).
- **Estado Global:** Zustand (ou React Context bem tipado) com persistência automática em `localStorage` (`try/catch`) + sincronização bidirecional opcional com **Firebase Realtime Database** via REST (`PUT`/`GET`).
- **PWA:** `manifest.webmanifest` + Service Worker básico para instalação na tela inicial do Android/desktop com ícone próprio e `theme-color` dinâmico.
- **Deploy:** pronto para GitHub Pages (`base: './'` no `vite.config.ts`).

### Contrato de Pastas (para o `/swarm` trabalhar sem conflito)

```text
src/
├── types/planner.ts           # Tipos compartilhados (Fase 1)
├── store/usePlannerStore.ts   # Estado, ações, localStorage, seed inicial (Fase 1)
├── styles/themes.css          # Tokens das 6 paletas, Vidro/Sólido, Claro/Escuro (Fase 1)
├── components/
│   ├── layout/                # Sidebar desktop, BottomNav mobile, Header, Toast (Fase 1)
│   ├── ui/                    # GlassPanel, CheckCircle, ToggleSwitch, ProgressRing (Fase 1)
│   ├── hoje/                  # Worker 1: Hero, Agenda, Frase, Sono, Água, Treino, Humor, Leitura, Próximos Passos
│   ├── metas/                 # Worker 2: Categorias, GoalCard (passos e quantidade), ModalNovaMeta
│   ├── semana/                # Worker 2: KPIs semanais, Grid 7 dias, ModalNovaTarefa (com repetição)
│   ├── mes/                   # Worker 3: Calendário heatmap, Mapa de hábitos do mês
│   ├── revisao/               # Worker 3: Formulário mensal, Nota 1-10, Resumo numérico, Gráfico Sono & Humor
│   ├── ajustes/               # Worker 4: Estilo/Cores, Gestão de hábitos (-/+), Firebase Sync, Backup JSON
│   └── gemini/                # Worker 4: Modal "Pedir ao Gemini" (interpretador local PT-BR + API opcional)
└── services/
    ├── firebaseSync.ts        # Worker 4: PUT/GET no nó /planner2027 com comparação de updatedAt
    └── geminiAssistant.ts     # Worker 4: Parser local PT-BR + chamada opcional Gemini REST API
```

---

## 2. Design System & Temas

- **Tipografia:** `Inter` (`400`, `500`, `600`, `700`, `800`), números com `tabular-nums`.
- **Superfícies:**
  - `vidro` (padrão): `backdrop-filter: blur(22px)`, bordas translúcidas sutis, fundo com gradientes radiais suaves, cantos `rounded-3xl` (24px).
  - `solido`: cards opacos limpos sem blur.
- **Tons:** `claro` | `escuro` (padrão `escuro`) + toggle **"Escurece à noite"** (força `escuro` automaticamente entre 18h e 06h).
- **6 Paletas:**
  1. `vinho` (padrão): escuro `#3b193f` → `#190d24`, destaque `#f4a4b4` | claro `#fde2e8` → `#fdf2f8`, destaque `#be185d`
  2. `amanhecer`: escuro `#0b63e5` → `#0b3c9d`, destaque `#7dd3fc` | claro `#dbeafe` → `#eff6ff`, destaque `#1d4ed8`
  3. `mare`: escuro `#026e81` → `#064454`, destaque `#5eead4` | claro `#cffafe` → `#ecfeff`, destaque `#0e7490`
  4. `cerrado`: escuro `#9a3412` → `#431407`, destaque `#fcd34d` | claro `#fef3c7` → `#fffbeb`, destaque `#b45309`
  5. `mata`: escuro `#047857` → `#064e3b`, destaque `#6ee7b7` | claro `#d1fae5` → `#ecfdf5`, destaque `#047857`
  6. `noite`: escuro `#1e293b` → `#0f172a`, destaque `#a5b4fc` | claro `#e2e8f0` → `#f8fafc`, destaque `#334155`

---

## 3. Funcionalidades por Aba

### 1) Hoje
- **Hero:** navegação `< data >` + botão "Voltar para hoje"; saudação dinâmica ("Bom dia / Boa tarde / Boa noite, Gabriel") ou **"Como foi esse dia"** para datas passadas; contador "X de Y cuidados do dia já foram feitos"; ilustração SVG minimalista (sol/nuvem de dia, lua/luzinhas à noite); anéis de progresso clicáveis (rolam até o card do cuidado); barra de progresso do ano (`Dia X de 365, Y% do ano`, meses `jan`..`dez`).
- **Agenda + Frase:** lista ordenada por horário, checkbox, exclusão no hover, input rápido que reconhece horários (`15h` → `15:00`); seção **"Ficou para trás"** com botão **"Trazer"** e botão **"Desfazer"**; card de frase motivacional com botão **"Trocar"**.
- **Faixa de Categorias:** 5 mini-cards clicáveis (`Saúde`, `Carreira`, `Relações`, `Aprender`, `Lazer`) com `%` que abrem a aba Metas filtrada.
- **Cards Interativos de Cuidados do Dia:**
  - **Sono:** anel central (`XhYY de 8h`) + controles `- / +` de 15 min para **Dormi às** e **Acordei às**, calculando automaticamente as horas dormidas.
  - **Água:** copo vertical animado que enche até a meta (padrão `2,5 L`), copos restantes e botões **Bebi um copo (+250 ml)**, **Garrafinha (+500 ml)** e **Tirar (-250 ml)**.
  - **Treino:** meta semanal `6x` (4x academia + 2x corrida), 7 bolinhas clicáveis **S T Q Q S S D** e botão **Treinei hoje / Desmarcar**.
  - **Humor:** seletor direto com 5 níveis (**Difícil**, **Baixo**, **Normal**, **Bem**, **Ótimo**).
  - **Leitura:** contador de páginas (meta padrão `20`) com **Mais 5**, **Mais 1** e **Tirar**.
  - **Próximos passos:** puxa até 3 passos pendentes das Metas 2027 com checkbox sincronizado.
  - **Meus hábitos:** exibe qualquer hábito extra criado em "Do seu jeito".

### 2) Metas 2027
- 5 categorias fixas: **Saúde**, **Carreira**, **Relações**, **Aprender**, **Lazer** (sem Finanças).
- 2 tipos de meta: **Em passos (checklist)** e **Por quantidade** (com quadradinhos visuais quando meta ≤ 24 e botões `Mais 1` / `Tirar`).
- **Metas iniciais (seed):**
  - *Saúde:* "Consolidar rotina 4x academia + 2x corrida" (passos) e "Correr 5 km contínuos com ritmo confortável" (passos).
  - *Carreira:* "Elevar padrão dos projetos na marcenaria" (passos).
  - *Relações:* "Tempo de qualidade com família e amigos" (passos).
  - *Aprender:* "Ler 12 livros em 2027" (quantidade: 12 livros).
  - *Lazer:* "Fim de semana em chalé na serra (Guaramiranga)" (passos) e "Jantar especial em 3 etapas em Fortaleza" (passos).

### 3) Semana
- Navegação `< 28 dez a 03 jan >` + botão **Essa semana**.
- 4 KPIs sincronizados com os dados reais: tarefas feitas (`X de Y`), treinos (`X de 6`), litros de água e humor médio da semana.
- Grid de 7 dias (Seg–Dom) destacando **Hoje** + modal **Nova tarefa** com opção **"Repetir toda semana?"** (gera próximas 8 semanas).

### 4) Mês
- Contador "X dias bem cuidados até aqui" (dias com ≥ 60% dos hábitos ativos concluídos).
- **Calendário heatmap:** intensidade proporcional à conclusão de hábitos + bolinha para tarefa pendente; clicar abre o dia na aba Hoje.
- **Mapa do mês:** matriz hábito × dias do mês (1..30/31) com total de dias que bateram a meta.

### 5) Revisão do mês
- Navegação de mês + botão **Esse mês**.
- 3 campos com auto-save: *O que foi bom?*, *O que foi difícil?*, *O que vai continuar em [próximo mês]?* + nota **1 a 10**.
- **O mês em números** (sono médio, água total, treinos, páginas lidas, tarefas feitas) + gráfico **Sono e humor** (barras de sono + pontos de humor).

### 6) Do seu jeito + Pedir ao Gemini
- Troca em tempo real de **Vidro/Sólido**, **Claro/Escuro**, **Escurece à noite** e **6 paletas**.
- Gestão de hábitos: ligar/desligar, ajustar meta (`- / +`), adicionar e remover hábitos personalizados.
- **Pedir ao Gemini:** parser local PT-BR (água, sono, treino, leitura, tarefas, tema/paleta) funcionando offline + campo opcional de chave Gemini API (`gemini-2.5-flash`) para respostas com IA real.
- **Firebase Realtime Database:** campos de URL + caminho separado (padrão `planner2027`), status em tempo real, merge seguro por `updatedAt`, e **Exportar / Restaurar JSON**.

---

## 4. Critérios de Qualidade (Definition of Done)

- Zero `alert()`, `confirm()` ou `prompt()` nativos (usar toasts e modais).
- Zero scroll horizontal em mobile (`390×844`) e layout equilibrado em desktop (`1440×900`).
- Proteção contra valores negativos em água/leitura/metas.
- Virada de ano (`31/12/2026` → `01/01/2027`) calculando dia do ano e mês corretamente.
- Toda alteração em uma aba reflete imediatamente em todas as outras e persiste após `F5`.
