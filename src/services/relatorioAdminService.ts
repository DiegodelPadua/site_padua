import "server-only";
import { Prisma } from "@prisma/client";
import { buscarDadosFinanceirosGestao, LIMITE_RELATORIO } from "../repositories/gestaoAdminRepository";
import { dataLocal, FiltroGestaoError, type FiltrosPeriodo } from "./gestaoAdminFiltros";

type Registro = Awaited<ReturnType<typeof buscarDadosFinanceirosGestao>>[number];
export type LancamentoGestao = { tipo: "Recebimento" | "Reembolso"; pagamentoId: number; pedidoId: number; data: string; valor: string; metodo: string; ambiente: "vendas" | "testes"; revisao: boolean };
function ambienteIdentificado(id: string | null): "vendas" | "testes" | null {
  if (!id || !/^ORD[A-Za-z0-9_-]{1,100}$/.test(id)) return null;
  return /^ORDTST/i.test(id) ? "testes" : "vendas";
}
function dinheiroValido(valor: Prisma.Decimal) { return valor.isFinite() && valor.greaterThan(0) && valor.decimalPlaces() <= 2; }
const noPeriodo = (data: Date, filtro: FiltrosPeriodo) => data >= filtro.de && data < filtro.ate;

// Recebimentos usam a data do comprovante salvo; reembolsos usam confirmadoEm.
// Não soma pedidos pendentes, tentativas recusadas nem solicitações de devolução.
export function montarRelatorioGestao(registros: Registro[], filtro: FiltrosPeriodo) {
  if (registros.length > LIMITE_RELATORIO) throw new FiltroGestaoError("O período supera 5.000 cobranças. Reduza as datas para gerar um relatório completo.");
  const lancamentos: LancamentoGestao[] = [];
  const avisos: string[] = [];
  let semIdentificacao = 0, inconsistentes = 0, reembolsosPendentes = 0;
  let recebimentosRepetidos = 0, estornosSemComprovante = 0;
  let recebimentos = new Prisma.Decimal(0), reembolsos = new Prisma.Decimal(0);
  const pedidosRecebidos = new Set<number>();
  const dias = new Map<string, { recebimentos: Prisma.Decimal; reembolsos: Prisma.Decimal }>();
  const produtos = new Map<string, { nome: string; cor: string; tamanho: string; quantidade: number; valor: Prisma.Decimal }>();
  const pagamentosVistos = new Set<number>();
  for (const registro of registros) {
    if (pagamentosVistos.has(registro.id)) { inconsistentes++; continue; }
    pagamentosVistos.add(registro.id);
    const ambiente = ambienteIdentificado(registro.identificadorExterno);
    if (!ambiente) { semIdentificacao++; continue; }
    if (filtro.ambiente !== "todos" && filtro.ambiente !== ambiente) continue;
    const provas = registro.transacoes;
    if (provas.length !== 1 || !["CONFIRMADO", "REVISAO_MANUAL"].includes(provas[0].status) ||
      !dinheiroValido(registro.valor) || !provas[0].valor.equals(registro.valor)) { inconsistentes++; continue; }
    const prova = provas[0];
    const refund = registro.reembolso;
    if (refund && (!dinheiroValido(refund.valor) || !refund.valor.equals(registro.valor) ||
      (refund.status === "CONFIRMADO" && (!refund.confirmadoEm || refund.confirmadoEm < prova.criadoEm)))) { inconsistentes++; continue; }
    const adicionar = (tipo: LancamentoGestao["tipo"], data: Date, valor: Prisma.Decimal) => {
      const dia = dataLocal(data);
      const resumo = dias.get(dia) ?? { recebimentos: new Prisma.Decimal(0), reembolsos: new Prisma.Decimal(0) };
      if (tipo === "Recebimento") { recebimentos = recebimentos.plus(valor); resumo.recebimentos = resumo.recebimentos.plus(valor); }
      else { reembolsos = reembolsos.plus(valor); resumo.reembolsos = resumo.reembolsos.plus(valor); }
      dias.set(dia, resumo);
      lancamentos.push({ tipo, pagamentoId: registro.id, pedidoId: registro.pedidoId, data: data.toISOString(), valor: valor.toFixed(2), metodo: registro.metodo ?? "Não informado", ambiente, revisao: prova.status === "REVISAO_MANUAL" });
    };
    if (noPeriodo(prova.criadoEm, filtro)) {
      adicionar("Recebimento", prova.criadoEm, registro.valor);
      const primeiroRecebimentoDoPedido = !pedidosRecebidos.has(registro.pedidoId);
      if (!primeiroRecebimentoDoPedido) recebimentosRepetidos++;
      pedidosRecebidos.add(registro.pedidoId);
      for (const item of primeiroRecebimentoDoPedido ? registro.pedido.itens : []) {
        const chave = JSON.stringify([item.varianteId, item.nomeProduto, item.cor, item.tamanho]);
        const produto = produtos.get(chave) ?? { nome: item.nomeProduto, cor: item.cor, tamanho: item.tamanho, quantidade: 0, valor: new Prisma.Decimal(0) };
        produto.quantidade += item.quantidade;
        produto.valor = produto.valor.plus(item.subtotal);
        produtos.set(chave, produto);
      }
    }
    if (refund?.status === "CONFIRMADO" && refund.confirmadoEm && noPeriodo(refund.confirmadoEm, filtro)) adicionar("Reembolso", refund.confirmadoEm, refund.valor);
    if (refund?.status === "CONSULTA_NECESSARIA" && noPeriodo(refund.criadoEm, filtro)) reembolsosPendentes++;
    if (registro.status === "ESTORNADO" && refund?.status !== "CONFIRMADO") estornosSemComprovante++;
  }
  if (recebimentosRepetidos) avisos.push(`${recebimentosRepetidos} recebimento(s) adicional(is) de pedidos já pagos no período. Confira os pedidos: dinheiro contado individualmente, produtos uma vez por pedido.`);
  if (estornosSemComprovante) avisos.push(`${estornosSemComprovante} pagamento(s) estornado(s) sem reembolso confirmado neste módulo. Confira no provedor.`);
  const emRevisao = lancamentos.filter(l => l.tipo === "Recebimento" && l.revisao).length;
  if (emRevisao) avisos.push(`${emRevisao} recebimento(s) em revisão manual entram nos totais financeiros, mas precisam de conferência do pedido.`);
  if (semIdentificacao) avisos.push(`${semIdentificacao} cobrança(s) sem identificação de Order ficaram fora dos totais.`);
  if (inconsistentes) avisos.push(`${inconsistentes} cobrança(s) com comprovantes inconsistentes ficaram fora dos totais. Confira os pagamentos antes de usar este relatório.`);
  if (reembolsosPendentes) avisos.push(`${reembolsosPendentes} reembolso(s) aguardam consulta e ainda não foram descontados.`);
  return {
    recebimentos: recebimentos.toFixed(2), reembolsos: reembolsos.toFixed(2), saldo: recebimentos.minus(reembolsos).toFixed(2),
    pedidosRecebidos: pedidosRecebidos.size,
    ticketMedio: pedidosRecebidos.size ? recebimentos.div(pedidosRecebidos.size).toFixed(2) : "0.00",
    avisos, lancamentos: lancamentos.sort((a, b) => b.data.localeCompare(a.data) || b.pagamentoId - a.pagamentoId),
    dias: [...dias].sort(([a], [b]) => b.localeCompare(a)).map(([dia, valor]) => ({ dia, recebimentos: valor.recebimentos.toFixed(2), reembolsos: valor.reembolsos.toFixed(2), saldo: valor.recebimentos.minus(valor.reembolsos).toFixed(2) })),
    produtos: [...produtos.values()].sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome)).map(p => ({ ...p, valor: p.valor.toFixed(2) })),
  };
}
export async function consultarRelatorioGestao(filtro: FiltrosPeriodo) {
  return montarRelatorioGestao(await buscarDadosFinanceirosGestao(filtro), filtro);
}
export function celulaCsvGestao(valor: string | number): string {
  let texto = String(valor);
  if (typeof valor === "string" && /^[\s\u0000-\u001f]*[=+@-]/.test(texto)) texto = `'${texto}`;
  return `"${texto.replaceAll('"', '""')}"`;
}
export function exportarRelatorioGestao(relatorio: ReturnType<typeof montarRelatorioGestao>, tipo: string): string {
  const linhas: (string | number)[][] = tipo === "produtos"
    ? [["Produto", "Cor", "Tamanho", "Unidades em pedidos pagos", "Valor dos itens BRL"], ...relatorio.produtos.map(p => [p.nome, p.cor, p.tamanho, p.quantidade, p.valor.replace(".", ",")])]
    : [["Tipo", "Pedido", "Pagamento", "Data (São Paulo)", "Valor BRL", "Método", "Ambiente", "Revisão manual"], ...relatorio.lancamentos.map(l => [l.tipo, l.pedidoId, l.pagamentoId, `${dataLocal(new Date(l.data))} ${new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(l.data))}`, l.valor.replace(".", ","), l.metodo, l.ambiente === "testes" ? "Teste" : "Sem marcador de teste", l.revisao ? "Sim" : "Não"])];
  const observacoes = relatorio.avisos.join(" | ");
  linhas[0].push("Observações do relatório");
  for (const linha of linhas.slice(1)) linha.push(observacoes);
  if (linhas.length === 1 && observacoes) linhas.push([...Array(linhas[0].length - 1).fill(""), observacoes]);
  return "\uFEFF" + linhas.map(linha => linha.map(celulaCsvGestao).join(";")).join("\r\n");
}
