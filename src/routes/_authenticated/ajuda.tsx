import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BookOpenText, CircleHelp, Search } from "lucide-react";
import { PageHeader } from "@/components/ds/page-header";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export const Route = createFileRoute("/_authenticated/ajuda")({
  ssr: false,
  head: () => ({ meta: [{ title: "FAQ e glossário — SCL Audit" }, { name: "description", content: "Entenda os termos e indicadores usados na auditoria." }] }),
  component: AjudaPage,
});

const faqs = [
  { question: "O que significa “Retido”?", answer: "É a diferença entre o valor base e o valor pago pela Stone. O painel calcula: valor base − valor pago. Essa diferença merece análise, mas o motivo e a possibilidade de contestação dependem dos achados da auditoria." },
  { question: "O que é “Valor com divergências”?", answer: "É a soma das diferenças dos achados que ainda estão pendentes ou foram marcados para contestar. É um valor identificado para análise; não significa que a Stone já reconheceu a dívida ou que o reembolso esteja garantido." },
  { question: "Qual é a diferença entre valor retido e valor com divergências?", answer: "Valor retido compara os totais da apuração: base menos pago. Valor com divergências soma diferenças de itens específicos encontrados pelas regras de auditoria. Os números podem ser diferentes porque medem coisas distintas." },
  { question: "O que quer dizer “Diferença de validação”?", answer: "Compara a soma dos pagamentos por ordem de serviço com o total informado no Consolidado da Stone, Ton e Bobina. Uma diferença indica que os totais das fontes não fecharam e precisa ser conferida." },
  { question: "O que acontece quando marco um achado como “Contestar”?", answer: "O achado fica identificado para a contestação. Você pode revisar os dados e observações antes de gerar os arquivos para envio à Stone, que é feito manualmente fora do sistema." },
  { question: "Como é calculada a receita não realizada?", answer: "É uma estimativa de ordens canceladas sem visita e sem técnico que não entraram na apuração. O cálculo usa a tabela de preços por produto, serviço e raio; quando não há raio conhecido, usa o menor valor de referência (R1). É uma estimativa, não um pagamento confirmado." },
  { question: "Por que uma franquia aparece como pendente?", answer: "A auditoria depende dos arquivos do Workinfinity e da Stone para o mesmo mês. Enquanto os dois não forem importados e processados, a franquia não aparece como processada." },
  { question: "O que são linhas realinhadas?", answer: "São linhas da apuração da Stone em que alguns valores vieram em colunas deslocadas. O sistema corrige o posicionamento antes de validar os totais e executar as regras, e informa quantas linhas foram ajustadas." },
];

const terms = [
  { term: "Achado", category: "Auditoria", definition: "Item apontado por uma das regras da auditoria para revisão. Cada achado pode ter diferença, motivo e status de análise." },
  { term: "Valor base", category: "Valores", definition: "Valor de referência das ordens de serviço na apuração da Stone, antes de comparar com o que foi pago." },
  { term: "Valor pago", category: "Valores", definition: "Valor registrado como pago para as ordens de serviço apuradas." },
  { term: "Retido", category: "Valores", definition: "Diferença total entre valor base e valor pago (base − pago). A barra mostra essa diferença como percentual do valor base." },
  { term: "Valor com divergências", category: "Valores", definition: "Soma das diferenças nos achados pendentes ou marcados para contestar. É um valor a revisar, não uma garantia de recebimento." },
  { term: "Receita não realizada", category: "Valores", definition: "Estimativa de receita de ordens canceladas sem visita e sem técnico, calculada a partir da tabela de preços. Não é valor pago nem necessariamente contestável." },
  { term: "Diferença de validação", category: "Conferência", definition: "Diferença entre os pagamentos somados por ordem de serviço e os totais de Stone, Ton e Bobina informados no Consolidado." },
  { term: "Linha realinhada", category: "Conferência", definition: "Linha cuja posição de valores foi corrigida pelo sistema porque veio com colunas deslocadas na apuração." },
  { term: "Pendente", category: "Status", definition: "Achado ainda não concluído na revisão. Seu valor continua incluído no total de divergências até uma decisão." },
  { term: "Contestar", category: "Status", definition: "Achado selecionado para compor a contestação que será revisada e enviada manualmente à Stone." },
  { term: "Aceito", category: "Status", definition: "Achado revisado e aceito, removido da fila de contestação." },
  { term: "R1", category: "Referência", definition: "Menor faixa de preço cadastrada para uma combinação de produto e serviço. É usada como referência conservadora quando o raio da cidade não está cadastrado." },
];

function AjudaPage() {
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  const filteredFaqs = useMemo(() => faqs.filter((item) => !normalized || `${item.question} ${item.answer}`.toLocaleLowerCase("pt-BR").includes(normalized)), [normalized]);
  const filteredTerms = useMemo(() => terms.filter((item) => !normalized || `${item.term} ${item.category} ${item.definition}`.toLocaleLowerCase("pt-BR").includes(normalized)), [normalized]);

  return (
    <div className="space-y-8">
      <PageHeader title="FAQ e glossário" description="Consulte o significado dos indicadores e termos da auditoria." />
      <label className="relative block max-w-xl">
        <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar um termo ou uma dúvida" aria-label="Buscar no FAQ e glossário" className="h-12 rounded-full bg-card pl-11" />
      </label>

      <section aria-labelledby="faq-heading" className="space-y-3">
        <h2 id="faq-heading" className="flex items-center gap-2 font-display text-xl"><CircleHelp aria-hidden="true" className="h-5 w-5 text-brand" />Perguntas frequentes</h2>
        {filteredFaqs.length ? <Accordion type="multiple" className="rounded-2xl border border-white/15 bg-card px-5">
          {filteredFaqs.map((item, index) => <AccordionItem key={item.question} value={`faq-${index}`}>
            <AccordionTrigger className="text-sm font-semibold hover:no-underline">{item.question}</AccordionTrigger>
            <AccordionContent className="max-w-4xl text-sm leading-6 text-muted-foreground">{item.answer}</AccordionContent>
          </AccordionItem>)}
        </Accordion> : <p className="rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">Nenhuma pergunta encontrada para essa busca.</p>}
      </section>

      <section aria-labelledby="glossary-heading" className="space-y-3">
        <h2 id="glossary-heading" className="flex items-center gap-2 font-display text-xl"><BookOpenText aria-hidden="true" className="h-5 w-5 text-brand" />Glossário</h2>
        {filteredTerms.length ? <dl className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredTerms.map((item) => <div key={item.term} className="rounded-2xl border border-white/15 bg-card p-5">
            <div className="flex items-start justify-between gap-3"><dt className="font-display text-base tracking-[-.02em]">{item.term}</dt><span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[10px] font-medium text-muted-foreground">{item.category}</span></div>
            <dd className="mt-3 text-sm leading-6 text-muted-foreground">{item.definition}</dd>
          </div>)}
        </dl> : <p className="rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">Nenhum termo encontrado para essa busca.</p>}
      </section>
      <p className="text-xs leading-5 text-muted-foreground">Os valores exibidos ajudam na conferência. A decisão de contestar cada item deve ser feita após revisar os dados de origem.</p>
    </div>
  );
}
