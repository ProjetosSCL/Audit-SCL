# DE-PARA — SCL Audit (Rastreabilidade)

> Matriz de rastreabilidade que liga **banco ↔ Edge Functions/RPCs ↔ páginas**. Os nomes aqui são idênticos aos de `docs/ESTRUTURA.md`: tabelas e RPCs em `snake_case`, Edge Functions em `kebab-case`, rotas do frontend com `/`. Se algum nome divergir do restante do pacote, o item está órfão e precisa ser corrigido.

## 1. Tabela (DB) → Functions/Endpoints → Páginas

| Tabela | Functions/Endpoints que a tocam | Páginas que a usam | Observação |
|---|---|---|---|
| `franchises` | `ingest-month-files` (resolve franquia), `associate-file-franchise`, `get_dashboard_cards`, `get_franchise_reconciliation`, `get_trend_series`, `get_findings` | `/` (Painel geral), `/franquia/:franchiseId/:month`, `/tendencia`, `/configuracoes` | Cadastro fixo das 8 franquias. SELECT por autenticado; INSERT/DELETE só `service_role`; UPDATE de nome/ativo pelo sócio em `/configuracoes`. |
| `franchise_name_aliases` | `ingest-month-files` (match por `raw_name_normalized`), `associate-file-franchise` (grava alias) | `/importar` (associação manual), `/configuracoes` (seção equivalência de nomes) | Editável diretamente pelo sócio (CRUD por autenticado). Match tolerante via `raw_name_normalized`. |
| `audit_periods` | `ingest-month-files` (cria/atualiza), `process-audit-period` (recalcula totais/contadores), `infer-price-table` (varre períodos), `ai-detect-anomalies`, `get_dashboard_cards`, `get_franchise_reconciliation`, `get_trend_series`, `get_findings`, `get_unmatched_os` | `/` (cards + seletor de mês), `/importar`, `/franquia/:franchiseId/:month`, `/tendencia` | Unidade de processamento = franquia + mês. INSERT/UPDATE por `service_role`; DELETE por autenticado (reprocessar/apagar mês). UNIQUE(`franchise_id`,`reference_month`). |
| `uploaded_files` | `ingest-month-files` (grava metadados + `dropped_pii_columns`), `associate-file-franchise`, `get-signed-upload-url`, `get-signed-download-url` | `/importar` | Binário fica no bucket `source-files`; a tabela só guarda metadados. INSERT/UPDATE por `service_role`. |
| `workinfinity_records` | `ingest-month-files` (insere linhas já sem PII), `process-audit-period` (cruza `chamado_key`), `get_unmatched_os` | `/franquia/:franchiseId/:month` (aba OS sem correspondência, origem dos achados) | **Nunca** armazena CPF/CNPJ, telefone, endereço (LGPD). INSERT/DELETE(cascade) por `service_role`; sem UPDATE. |
| `stone_os_records` | `ingest-month-files` (insere já realinhadas), `process-audit-period` (regras 1–8), `infer-price-table` (moda por produto+grupo+raio), `get_franchise_reconciliation`, `get_unmatched_os` | `/franquia/:franchiseId/:month` (Resumo, OS sem correspondência) | Correção de "(Tratamento) Sem Retorno" marcada em `was_realigned`. Índice (`stonecode`,`data_atendimento`) alimenta a regra 5. |
| `stone_triagem_records` | `ingest-month-files` (aba Triagem), `process-audit-period` (regra 9) | `/franquia/:franchiseId/:month` (aba Triagem) | Valor esperado R$ 5 por equipamento GOOD; soma conferida contra `consolidado_triagem`. |
| `stone_bonificacao_records` | `ingest-month-files` (aba Bonificação) | `/franquia/:franchiseId/:month` (aba Bonificação) | Campos RV_* variáveis guardados em `rv_payload` (jsonb). Exibição informativa. |
| `audit_rules` | `process-audit-period` (lê `is_enabled` para decidir quais regras rodar) | `/configuracoes` (liga/desliga das 9 regras) | Seed por `service_role` (ids 1..9); UPDATE de `is_enabled` por autenticado. Afeta só geração de novos achados. |
| `audit_findings` | `process-audit-period` (gera achados), `ai-explain-finding` (grava `ai_explanation`), `ai-suggest-contestation` (grava `ai_contestation_text`), `ai-detect-anomalies` (findings `info`), `export-contestation` (lê `review_status='contestar'`), `get_findings`, `get_dashboard_cards` (contagem/valor em risco) | `/` (contadores), `/franquia/:franchiseId/:month` (aba Achados), `/contestacao` | Tabela central da revisão. UPDATE de status/observação/IA por autenticado; INSERT/DELETE por `service_role`. Índices para os filtros da aba Achados. |
| `price_table_entries` | `infer-price-table` (popula moda sem sobrescrever override), `process-audit-period` (regra 7 compara valor base) | `/configuracoes` (tabela de preços editável) | `is_manual_override=true` protege a linha de ser sobrescrita pela inferência. UPDATE por autenticado. |
| `ai_usage_log` | `ai-explain-finding`, `ai-suggest-contestation`, `ai-detect-anomalies` (registram custo/tokens) | *(sem página dedicada; leitura ad-hoc)* | Controle de custo da IA opcional. INSERT por `service_role`; SELECT por autenticado; sem UPDATE/DELETE. |

## 2. Function/Endpoint → Tabelas → Páginas (caminho inverso)

| Function/Endpoint | Tabelas que toca | Página(s) que chama | Observação |
|---|---|---|---|
| `ingest-month-files` (Edge) | `uploaded_files`, `franchises`, `franchise_name_aliases`, `audit_periods`, `workinfinity_records`, `stone_os_records`, `stone_triagem_records`, `stone_bonificacao_records` | `/importar` (clique "Importar mês") | Descarta PII (LGPD), parseia CSV Latin-1 (`;`) e XLSX (4 abas), limpa seriais `="ABC"`→`ABC`, realinha linhas "Sem Retorno" e conta `realigned_rows_count`. Dispara `process-audit-period` ao final. |
| `process-audit-period` (Edge) | `audit_periods`, `workinfinity_records`, `stone_os_records`, `stone_triagem_records`, `audit_rules`, `audit_findings` | `/importar` (automático), `/franquia/:franchiseId/:month` ("reprocessar") | Valida total vs Consolidado, cruza `chamado_key`=`os_key`, roda as 9 regras habilitadas, recalcula `open_findings_count`/`value_at_risk`/totais. |
| `infer-price-table` (Edge) | `stone_os_records`, `price_table_entries`, `audit_periods` | `/importar` (após ingestão), `/configuracoes` (sob demanda) | Calcula moda de `valor_base_os` por `produto`+`grupo_servico`+`raio`; não sobrescreve `is_manual_override`. |
| `associate-file-franchise` (Edge) | `franchise_name_aliases`, `uploaded_files`, `franchises`, `audit_periods` | `/importar` (tela de associação manual) | Grava o alias do nome não reconhecido e reprocessa o arquivo pendente; associação fica salva para meses futuros. |
| `ai-explain-finding` (Edge) | `audit_findings`, `ai_usage_log` | `/franquia/:franchiseId/:month` (aba Achados) | Claude Sonnet 4.6; grava `ai_explanation`. Sob demanda, logado para controle de custo. |
| `ai-suggest-contestation` (Edge) | `audit_findings`, `ai_usage_log` | `/franquia/:franchiseId/:month` (aba Achados), `/contestacao` | Gera `ai_contestation_text` para achado marcado "Contestar". Sob demanda. |
| `ai-detect-anomalies` (Edge) | `audit_periods`, `stone_os_records`, `audit_findings`, `ai_usage_log` | `/` (Painel), `/franquia/:franchiseId/:month` (Detalhe) | Envia estatísticas agregadas à IA; retorna findings `info` fora das 9 regras. |
| `export-contestation` (Edge) | `audit_findings`, `franchises`, `audit_periods` | `/contestacao` | Gera XLSX + PDF por franquia com achados `review_status='contestar'`, salva em `contestation-exports`, retorna signed URLs. |
| `get-signed-upload-url` (Edge) | `uploaded_files` *(referência)* | `/importar` | Emite signed URL de escrita para o bucket privado `source-files`. |
| `get-signed-download-url` (Edge) | `uploaded_files`, `audit_findings` *(exports)* | `/importar`, `/contestacao` | Emite signed URL de leitura para `source-files` / `contestation-exports`. |
| `get_dashboard_cards(p_reference_month date)` (RPC) | `franchises`, `audit_periods`, `audit_findings` | `/` (Painel geral) | Retorna por franquia: valor base, valor pago, diferença, achados abertos, valor em risco. |
| `get_franchise_reconciliation(p_audit_period_id uuid)` (RPC) | `audit_periods`, `stone_os_records`, `franchises` | `/franquia/:franchiseId/:month` (aba Resumo) | Reconciliação base × pago + diferença + `total_validation_diff`. |
| `get_findings(p_audit_period_id uuid, filtros…)` (RPC) | `audit_findings`, `audit_rules`, `franchises` | `/franquia/:franchiseId/:month` (aba Achados) | Filtros por regra, gravidade, status, técnico, cidade, serviço. |
| `get_trend_series(p_franchise_id uuid, p_consolidated bool)` (RPC) | `audit_periods`, `audit_findings`, `franchises` | `/tendencia` | Séries mensais (% valor base retido, valor em risco, qtd OS, retenção por regra) + flag de variação atípica. |
| `get_unmatched_os(p_audit_period_id uuid)` (RPC) | `workinfinity_records`, `stone_os_records`, `audit_periods` | `/franquia/:franchiseId/:month` (aba OS sem correspondência) | OS sem correspondência nas duas direções (regras 1 e 2). |

> **Verificação de órfãos:** todas as 12 tabelas da ESTRUTURA aparecem na Tabela 1; todas as 9 Edge Functions e 5 RPCs aparecem na Tabela 2. A única tabela sem página dedicada é `ai_usage_log` (consulta ad-hoc de custo, por design). Todas as páginas de `docs/ESTRUTURA.md` (`/login`, `/`, `/importar`, `/franquia/:franchiseId/:month`, `/tendencia`, `/contestacao`, `/configuracoes`) estão cobertas — exceto `/login`, que usa apenas Supabase Auth e não toca tabelas de negócio. `/ajuda` é uma página informativa adicional, sem acesso ao banco.

## 3. Storage sem tabela de negócio

| Bucket | Uso | Acesso |
|---|---|---|
| `source-files/user-avatars/{auth.uid()}/avatar` | Foto de perfil associada a `auth.users.raw_user_meta_data.avatar_path` | Usa bucket privado `source-files`; migração `20261209000000_user_avatar_storage_policies.sql` limita SELECT/INSERT/UPDATE ao caminho da própria conta. |
