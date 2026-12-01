# Design system do SCL Audit

Auditoria feita em 30/11/2026 e primeira versão do sistema. O produto é uma ferramenta interna de conferência financeira para 4 sócios: o vocabulário visual é o de um **livro-razão** (tabelas, colunas de valores alinhadas por dígito, totais em rodapé), não o de um site de marketing.

## O que a auditoria encontrou

| Categoria | Antes | Depois |
|---|---|---|
| Cores fixas no código (`red-100`, `amber-800`, hex) | 74 ocorrências em 7 arquivos | 0 fora de `components/ui` e da página de erro do servidor |
| Cor da marca | nenhuma (tema cinza-azulado padrão do shadcn) | verde da Stone em tokens (`--primary`, `--brand`) |
| Cores com significado (sucesso, atenção, erro, info) | não existiam; cada tela inventava a sua | tokens `--success`, `--warning`, `--danger`, `--info` (+ `-soft`), com modo escuro |
| Fonte | fonte do sistema | IBM Plex Sans (interface) e IBM Plex Mono (disponível para códigos) |
| Indicadores (KPI) | 3 implementações diferentes | `MetricStrip` |
| Estado (pill, severidade) | 4 implementações | `StatusPill` |
| Avisos | 5 blocos copiados | `Notice` |
| Seletor de mês | 3 variações (select, input nativo, `capitalize` quebrando "Outubro De 2026") | `MonthPicker` + `src/lib/months.ts` |
| Menu lateral | item "Detalhe da franquia" que não é uma tela; sem versão de celular | franquias listadas com situação; menu em gaveta no celular |
| Estados vazios | traços (—) repetidos | ação direta ("Enviar a apuração da Stone desta franquia") |

## Tokens (`src/styles.css`)

Todos em `oklch`, definidos em `:root` e `.dark`, expostos ao Tailwind em `@theme inline`.

| Grupo | Tokens | Uso |
|---|---|---|
| Superfície | `background`, `card`, `muted`, `border` | papel esverdeado; cartão branco; divisórias de 1px |
| Marca | `primary`, `brand` | `primary` = verde escuro (contraste AA com branco) para botões e links; `brand` = verde vivo só para indicadores |
| Significado | `success`, `warning`, `danger`, `info` e `-soft` | texto escuro sobre fundo suave. Nunca usar só cor: sempre com texto |
| Gráficos | `chart-1` a `chart-8` | uma cor por franquia |
| Menu | `sidebar*` | verde-floresta escuro; item ativo com filete na cor da marca |
| Tipografia | `font-sans`, `font-mono`, classe `.num` | valores em dinheiro: sempre `.num` (algarismos tabulares) e `whitespace-nowrap` |
| Forma | `--radius: 0.5rem` | sem sombras decorativas: hierarquia por borda e fundo |

Para trocar pelas cores oficiais da Stone, altere só os valores de `--primary`, `--brand` e `--sidebar*` em `src/styles.css`.

## Componentes (`src/components/ds`)

### StatusPill
Estado curto em texto com ponto colorido. Variantes (`tone`): `neutral`, `success`, `warning`, `danger`, `info`. Uso: situação da franquia, prioridade de achado. Não use sozinho para transmitir um valor: o texto é obrigatório.

### MetricStrip
Faixa de indicadores numa única superfície. Props: `items[{ label, value, hint?, tone?, lead? }]`. `lead` dá mais largura ao primeiro indicador (o número que decide a ação: valor em risco). No celular vira 2 colunas e o `lead` ocupa a linha inteira. Os valores nunca quebram linha.

### Notice
Aviso em linha. Props: `tone` (`success|warning|danger|info`), `title` (o que aconteceu), `children` (o que fazer), `action`. Erros usam `role="alert"`; os demais, `role="status"`. Regra de texto: o título diz o fato, o corpo diz a próxima ação; sem pedido de desculpas.

### PageHeader
Caminho (opcional), título, descrição e ações. Empilha no celular. Todas as telas começam por ele.

### MonthPicker
Seletor único de mês (`YYYY-MM`), com rótulo "outubro de 2026". Fonte de verdade das opções: `monthOptions()` em `src/lib/months.ts`.

### RetentionBar
Fração do valor base retida pela Stone. A parte vermelha é o retido; o texto ao lado repete o percentual (acessível por `aria-label`).

## Padrões

- **Livro-razão (Painel):** uma linha por franquia, valores à direita, linha de total no rodapé. Linha sem dados mostra a ação em vez de traços.
- **Navegação:** menu lateral agrupado (Operação, Análise, Franquias, Sistema). A situação de cada franquia aparece como ponto com texto para leitores de tela.

## Acessibilidade

- Contraste: texto e botões `primary` com branco ≥ 4,5:1; estados usam texto escuro sobre fundo suave.
- Teclado: todos os itens do menu, links de tabela e botões têm foco visível; a gaveta do celular fecha ao navegar.
- Leitor de tela: pontos de situação têm texto (`sr-only`); a barra de retenção tem `aria-label`.

## Fazer e não fazer

| Fazer | Não fazer |
|---|---|
| Usar tokens (`text-danger`, `bg-warning-soft`) | Escrever `red-600`, `amber-100` ou hex em telas |
| Mostrar dinheiro com `.num` e sem quebra | Deixar "R$ 134,00" quebrar em duas linhas |
| Dar a próxima ação em estados vazios e erros | Preencher vazio com "—" ou "Sem dados" sozinho |
| Um único seletor de mês (`MonthPicker`) | Criar novo select de mês por tela |

## Pendências conhecidas

- Telas Importar, Contestação e Configurações usam os tokens novos, mas ainda não foram reorganizadas com `PageHeader`.
- As fontes vêm do Google Fonts. Para funcionar offline ou sem rastreio de terceiros, instale `@fontsource/ibm-plex-sans` e `@fontsource/ibm-plex-mono`.
