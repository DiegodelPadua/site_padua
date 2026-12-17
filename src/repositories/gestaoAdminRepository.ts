import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import type { FiltrosPeriodo } from "../services/gestaoAdminFiltros";

export const TAMANHO_PAGINA_GESTAO = 20;
export const LIMITE_RELATORIO = 5000;

export async function listarClientesGestao(busca: string, pagina: number) {
  const where: Prisma.UsuarioWhereInput = { perfil: "CLIENTE", ...(busca ? { OR: [
    { email: { contains: busca } }, { telefone: { contains: busca } },
    { AND: busca.split(/\s+/).map(parte => ({ OR: [{ nome: { contains: parte } }, { sobrenome: { contains: parte } }] })) },
  ] } : {}) };
  const [total, clientes] = await Promise.all([
    prisma.usuario.count({ where }),
    prisma.usuario.findMany({ where, skip: (pagina - 1) * TAMANHO_PAGINA_GESTAO, take: TAMANHO_PAGINA_GESTAO, orderBy: { id: "desc" }, select: {
      id: true, nome: true, sobrenome: true, email: true, telefone: true, criadoEm: true,
      _count: { select: { pedidos: true, enderecos: true } },
    } }),
  ]);
  return { total, clientes };
}
export async function consultarClienteGestao(id: number, pagina: number) {
  const cliente = await prisma.usuario.findFirst({ where: { id, perfil: "CLIENTE" }, select: {
    id: true, nome: true, sobrenome: true, email: true, telefone: true, criadoEm: true,
    enderecos: { orderBy: [{ principal: "desc" }, { id: "desc" }], take: 10, select: { id: true, apelido: true, destinatario: true, cep: true, logradouro: true, numero: true, complemento: true, bairro: true, cidade: true, estado: true, principal: true } },
    _count: { select: { pedidos: true, enderecos: true } },
  } });
  if (!cliente) return null;
  const pedidos = await prisma.pedido.findMany({ where: { usuarioId: id }, skip: (pagina - 1) * TAMANHO_PAGINA_GESTAO, take: TAMANHO_PAGINA_GESTAO, orderBy: { id: "desc" }, select: {
    id: true, status: true, criadoEm: true, valorTotal: true,
    pagamentos: { orderBy: { id: "desc" }, take: 1, select: { status: true } },
    entrega: { select: { modalidadeFrete: true, transportadora: true } },
  } });
  return { cliente, pedidos };
}
export async function listarEstoqueGestao(busca: string, situacao: string, pagina: number) {
  const condicoes: Prisma.VarianteProdutoWhereInput[] = [];
  if (busca) condicoes.push({ OR: [{ sku: { contains: busca } }, { cor: { contains: busca } }, { tamanho: { contains: busca } }, { produto: { nome: { contains: busca } } }] });
  if (situacao === "zerado") condicoes.push({ quantidade: 0 });
  if (situacao === "baixo") condicoes.push({ quantidade: { gt: 0, lte: 3 } });
  if (situacao === "inativo") condicoes.push({ OR: [{ ativa: false }, { produto: { ativo: false } }, { produto: { categoria: { ativa: false } } }] });
  const where: Prisma.VarianteProdutoWhereInput = { AND: condicoes };
  const [total, saldo, variantes] = await Promise.all([
    prisma.varianteProduto.count({ where }),
    prisma.varianteProduto.aggregate({ where, _sum: { quantidade: true } }),
    prisma.varianteProduto.findMany({ where, skip: (pagina - 1) * TAMANHO_PAGINA_GESTAO, take: TAMANHO_PAGINA_GESTAO, orderBy: [{ quantidade: "asc" }, { id: "asc" }], select: {
      id: true, tamanho: true, cor: true, sku: true, quantidade: true, ativa: true,
      produto: { select: { id: true, nome: true, ativo: true, categoria: { select: { ativa: true } } } },
    } }),
  ]);
  return { total, saldo: saldo._sum.quantidade ?? 0, variantes };
}
export async function consultarMovimentosGestao(id: number, pagina: number) {
  const variante = await prisma.varianteProduto.findUnique({ where: { id }, select: { id: true, sku: true, cor: true, tamanho: true, quantidade: true, produto: { select: { id: true, nome: true } } } });
  if (!variante) return null;
  const [total, movimentos] = await Promise.all([
    prisma.movimentacaoEstoque.count({ where: { varianteId: id } }),
    prisma.movimentacaoEstoque.findMany({ where: { varianteId: id }, skip: (pagina - 1) * TAMANHO_PAGINA_GESTAO, take: TAMANHO_PAGINA_GESTAO, orderBy: { id: "desc" }, select: { id: true, tipo: true, quantidade: true, saldoAnterior: true, saldoPosterior: true, motivo: true, criadoEm: true, pedidoId: true } }),
  ]);
  return { variante, total, movimentos };
}
export async function buscarDadosFinanceirosGestao(filtro: FiltrosPeriodo) {
  const intervalo = { gte: filtro.de, lt: filtro.ate };
  return prisma.pagamento.findMany({
    where: { OR: [
      { transacoes: { some: { tipo: "APROVACAO_MP", criadoEm: intervalo } } },
      { reembolso: { is: { OR: [{ confirmadoEm: intervalo }, { criadoEm: intervalo }] } } },
    ] },
    take: LIMITE_RELATORIO + 1, orderBy: { id: "asc" },
    select: {
      id: true, pedidoId: true, valor: true, status: true, metodo: true, identificadorExterno: true,
      transacoes: { where: { tipo: "APROVACAO_MP" }, take: 2, orderBy: { id: "asc" }, select: { id: true, status: true, valor: true, criadoEm: true } },
      reembolso: { select: { id: true, status: true, valor: true, criadoEm: true, confirmadoEm: true } },
      pedido: { select: { status: true, itens: { select: { varianteId: true, nomeProduto: true, cor: true, tamanho: true, quantidade: true, subtotal: true } } } },
    },
  });
}
