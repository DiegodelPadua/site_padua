import "server-only";
import { createHash } from "node:crypto";

export type DocumentoPolitica = { titulo: string; versao: string; hash: string; conteudo: string; secoes: { titulo: string; paragrafos: string[] }[] };
export const IDENTIFICACAO_LOJA = { nome: "Pádua.Culture", contato: "paduaculture@gmail.com" } as const;
const baseVersao = "2026-12-v1";
function documento(titulo: string, secoes: DocumentoPolitica["secoes"]): DocumentoPolitica {
  const conteudo = JSON.stringify({ titulo, loja: IDENTIFICACAO_LOJA, baseVersao, secoes });
  const hash = createHash("sha256").update(conteudo, "utf8").digest("hex");
  return { titulo, versao: `${baseVersao}-${hash.slice(0, 12)}`, hash, conteudo, secoes };
}
export const termosUso = documento("Termos de Uso", [
  { titulo: "1. Loja e atendimento", paragrafos: [
    "Estes termos descrevem o uso da loja on-line Pádua.Culture e as condições gerais de cadastro e compra. O contato público de atendimento é paduaculture@gmail.com.",
    "Dúvidas sobre conta, pedidos, entrega, cancelamento e devolução podem ser encaminhadas a esse endereço. As informações específicas de cada compra são apresentadas no produto, no checkout e no pedido.",
  ] },
  { titulo: "2. Cadastro e segurança da conta", paragrafos: [
    "Informe dados verdadeiros e mantenha seus contatos e endereços atualizados. Guarde sua senha e não compartilhe o acesso. Avise o atendimento caso suspeite de acesso indevido.",
    "A conta permite acompanhar pedidos e manter dados cadastrais. A loja pode limitar usos fraudulentos ou que comprometam sua segurança, sem afastar direitos do consumidor ou obrigações relativas a compras já realizadas.",
  ] },
  { titulo: "3. Produtos, preços e confirmação", paragrafos: [
    "Confira descrição, tamanho, cor, fotografias, preço, quantidade e disponibilidade antes de concluir o pedido. Características próprias de peças transformadas são apresentadas na descrição de cada produto.",
    "O checkout apresenta os itens e o total da compra, incluindo frete e descontos aplicáveis. Uma tentativa de pagamento ou reserva de estoque não equivale a pagamento confirmado. A situação do pedido é apresentada na conta do cliente.",
    "Se houver indisponibilidade ou erro relevante que impeça atender uma compra, a loja entrará em contato para explicar a situação e oferecer as soluções aplicáveis, respeitando os direitos do consumidor.",
  ] },
  { titulo: "4. Pagamento", paragrafos: [
    "O pagamento é processado pelo Mercado Pago, conforme os meios disponibilizados no checkout. A aprovação depende da confirmação do provedor. Não envie senhas, códigos de segurança ou dados completos de cartão por e-mail ao atendimento.",
    "A loja registra informações necessárias para conciliar o pagamento e acompanhar o pedido. Os dados pessoais envolvidos no processamento são descritos na Política de Privacidade.",
  ] },
  { titulo: "5. Entrega e retirada", paragrafos: [
    "As modalidades disponíveis, o valor do frete e as estimativas de transporte são apresentados no checkout conforme o endereço informado. Estimativa de transporte não significa que o produto já foi preparado ou postado. O acompanhamento do pedido informa as etapas de preparação e envio.",
    "Quando selecionada, a retirada no local é gratuita e ocorre em Barueri — SP. Endereço e horário devem ser combinados com o atendimento após a confirmação do pedido. Aguarde a combinação antes de se deslocar. O endereço de retirada não é publicado na loja.",
    "Problemas de entrega, atraso ou informação incorreta devem ser comunicados ao atendimento para acompanhamento e solução. Estas condições não afastam os direitos previstos na legislação.",
  ] },
  { titulo: "6. Cancelamento, arrependimento e problemas com o produto", paragrafos: [
    "Em compras on-line, o consumidor pode exercer o direito de arrependimento no prazo legal de 7 dias corridos a partir do recebimento do produto, conforme o Código de Defesa do Consumidor. Entre em contato pelo e-mail de atendimento para receber as orientações de devolução e reembolso, sem ônus quando aplicável ao arrependimento legal.",
    "Também é possível solicitar cancelamento pelos recursos disponíveis no pedido ou pelo atendimento. Se o pedido já foi enviado ou retirado, pode ser necessário organizar a devolução. Uma solicitação ou aprovação de análise não significa que o dinheiro já foi devolvido; a confirmação do reembolso deve ser acompanhada no pedido e no meio de pagamento.",
    "O atendimento informará as instruções de retorno e acompanhará a solução. A forma e o prazo de disponibilização do valor dependem também do meio de pagamento e da instituição responsável, sem afastar os prazos e direitos legais.",
    "Caso identifique defeito, divergência ou outro problema, procure o atendimento para análise e solução conforme a legislação aplicável. O prazo de arrependimento não substitui as garantias legais nem limita outros direitos do consumidor.",
  ] },
  { titulo: "7. Privacidade e registro do aceite", paragrafos: [
    "Ao criar a conta, você aceita estes termos e declara ciência da Política de Privacidade apresentada. A loja registra a data, a versão e o conteúdo desses documentos associados ao cadastro. Essa ciência não é autorização genérica para qualquer uso de dados ou envio de publicidade.",
    "Os termos apresentados no cadastro ficam preservados no registro de aceite. Alterações posteriores podem ser comunicadas conforme sua relevância e não apagam o histórico nem afastam direitos relativos a compras anteriores.",
  ] },
  { titulo: "8. Legislação aplicável", paragrafos: [
    "Aplicam-se as leis brasileiras, inclusive o Código de Defesa do Consumidor e a Lei Geral de Proteção de Dados Pessoais. Nenhuma disposição destes termos deve ser interpretada como renúncia a direitos assegurados ao consumidor.",
  ] },
]);
export const politicaPrivacidade = documento("Política de Privacidade", [
  { titulo: "1. Responsável e contato", paragrafos: [
    "Esta política explica o tratamento de dados pessoais na loja Pádua.Culture. Para assuntos de privacidade, dúvidas e solicitações sobre seus dados, entre em contato por paduaculture@gmail.com.",
  ] },
  { titulo: "2. Dados tratados", paragrafos: [
    "O cadastro utiliza nome, sobrenome, e-mail, senha e telefone quando informado. A senha é armazenada na forma de hash, não como texto original. Também podem ser registrados endereços, itens da sacola, pedidos, entregas, solicitações de cancelamento e reembolso, conforme o uso da loja.",
    "O histórico de pagamentos utiliza informações como identificadores da cobrança, método de pagamento, valor, situação e comprovantes de confirmação. Os dados de pagamento solicitados no ambiente do Mercado Pago são tratados por esse provedor segundo suas próprias informações de privacidade.",
    "A loja também registra a data, versão e conteúdo dos termos aceitos e da política apresentada no cadastro. Cookies de sessão e informações técnicas necessárias à operação podem ser usados para autenticação, segurança e diagnóstico de falhas.",
  ] },
  { titulo: "3. Finalidades e bases do tratamento", paragrafos: [
    "Os dados são utilizados para criar e manter a conta, autenticar o acesso, atender solicitações, processar compras e pagamentos, separar e entregar produtos, organizar retiradas, acompanhar pedidos e tratar cancelamentos e reembolsos.",
    "Conforme a finalidade, o tratamento pode se apoiar na execução de contrato ou procedimentos relacionados, no cumprimento de obrigações legais ou regulatórias, no exercício regular de direitos e, quando cabível, no legítimo interesse com avaliação dos direitos do titular. Quando uma atividade exigir consentimento, ele deverá ser solicitado de forma específica e poderá ser revogado nas condições legais.",
    "A ciência desta política não substitui o consentimento específico quando ele for necessário. O aceite do cadastro não inclui adesão a promoções ou publicidade.",
  ] },
  { titulo: "4. Compartilhamento necessário", paragrafos: [
    "Dados necessários ao pagamento são compartilhados com o Mercado Pago. Dados necessários à cotação, postagem e entrega podem ser compartilhados com o Melhor Envio e com a transportadora utilizada. Os dados envolvidos variam conforme o serviço e a modalidade escolhidos.",
    "A operação também utiliza serviços de hospedagem e infraestrutura, como a Hostinger. Prestadores e pessoas autorizadas acessam dados na medida necessária à operação, atendimento e segurança. Informações podem ser fornecidas quando houver obrigação legal ou ordem válida de autoridade competente.",
    "Os prestadores podem utilizar infraestrutura fora do Brasil. Quando houver transferência internacional, devem ser observadas as regras e garantias aplicáveis da LGPD. As informações dos próprios prestadores também devem ser consultadas para conhecer seus tratamentos independentes.",
  ] },
  { titulo: "5. Cookies e armazenamento no navegador", paragrafos: [
    "A loja utiliza cookie de sessão para reconhecer o acesso autenticado. A sacola e uma tentativa de checkout podem ser mantidas no armazenamento local do navegador para continuidade da compra. O registro de aceite não é gravado apenas no navegador: ele é associado ao cadastro no servidor.",
    "Você pode gerenciar cookies e armazenamento pelas configurações do navegador. O bloqueio de recursos necessários pode afetar o login ou a continuidade da compra. Esta etapa do cadastro não instala ferramentas novas de publicidade ou rastreamento opcional.",
  ] },
  { titulo: "6. Conservação e segurança", paragrafos: [
    "Os dados são mantidos pelo tempo necessário às finalidades informadas e às obrigações legais, regulatórias e de exercício de direitos aplicáveis. A exclusão de uma conta pode não permitir a eliminação imediata de registros de compra, pagamento ou atendimento cuja conservação seja necessária.",
    "São utilizadas medidas técnicas e organizacionais compatíveis com a operação, como controle de acesso e proteção de credenciais. Nenhum sistema é isento de riscos. Se houver incidente relevante com dados pessoais, serão adotadas as providências e comunicações exigidas pela legislação.",
  ] },
  { titulo: "7. Direitos e solicitações", paragrafos: [
    "Nos termos da LGPD, você pode solicitar confirmação e acesso ao tratamento, correção de dados e, quando aplicável, anonimização, bloqueio, eliminação, portabilidade, informações sobre compartilhamento e revisão de decisões automatizadas, entre outros direitos previstos em lei.",
    "Quando o tratamento depender de consentimento, também é possível solicitar sua revogação e informações sobre as consequências. Para proteger seus dados, o atendimento pode precisar confirmar sua identidade antes de responder. Não envie senhas ou dados completos de cartão junto com o pedido.",
    "Utilize paduaculture@gmail.com para essas solicitações. As respostas observarão os prazos e condições legais. Você também pode recorrer à Autoridade Nacional de Proteção de Dados e aos órgãos competentes.",
  ] },
  { titulo: "8. Atualizações", paragrafos: [
    "Esta política pode ser atualizada para refletir mudanças na operação e na legislação. A versão apresentada no cadastro fica identificada e preservada no registro de ciência. Mudanças relevantes serão tratadas conforme a natureza do tratamento e as exigências aplicáveis.",
  ] },
]);
export function situacaoPublicacaoPoliticas() {
  const valor = process.env.POLITICAS_CADASTRO_PUBLICADAS;
  const publicadas = valor === "true";
  const configuracaoInvalida = valor !== undefined && valor !== "" && valor !== "false" && valor !== "true";
  return { publicadas, cadastroDisponivel: !configuracaoInvalida, configuracaoInvalida };
}
