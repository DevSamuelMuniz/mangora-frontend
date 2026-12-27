import type { Locale } from "@/i18n/config";

const pt = {
  name: "Ano Novo Mangora", occasion: "Um ano novo para o seu negócio",
  discount: "de desconto", period: "por {months} meses", plans: "Em todos os planos pagos",
  included: "Start, Business e Premium", choose: "Escolher meu plano", demo: "Conhecer o Mangora",
  ribbon: ["Caixa fechando certo", "Estoque sob controle", "O ano começando leve"],
  features: "O ano vira. A gestão acompanha.",
  featureCopy: "Vendas, estoque, encomendas e financeiro em um só lugar, do primeiro atendimento ao fechamento do caixa. Do Business para cima, seu cliente também pede pelo link público, você é avisado por notificação e e-mail e conta com o WhatsApp, com módulo automático opcional. O Start não inclui link público nem WhatsApp.",
  demoTitle: "Por trás de um bom ano, uma operação organizada.",
  pricingTitle: "Escolha o plano. O ano novo já vem com desconto.",
  pricingCopy: "{percent}% de desconto por {months} meses nos planos Start, Business e Premium, além dos 7 dias grátis sem cartão de todos os planos. Link público de pedido/orçamento e WhatsApp a partir do Business; o Start não inclui esses recursos. Enterprise tem condições sob consulta.",
  closing: "Comece o ano com o negócio em ordem.",
  closingCopy: "Organize vendas, estoque e financeiro agora e atravesse o ano com os números na mão.",
  question: "Como funciona a oferta de Ano Novo?",
  answer: "Durante a campanha ativa, o desconto de {percent}% é aplicado automaticamente na contratação dos planos elegíveis por {months} meses, uma vez por conta de cobrança. Depois, volta o preço regular. Não acumula com cupons. O desconto é sobre a mensalidade e não se confunde com os 7 dias grátis sem cartão, que valem para Start, Business e Premium. Enterprise é negociado com o comercial.",
};
type NewYearCopy = typeof pt;
const en: NewYearCopy = {
  name: "Mangora New Year", occasion: "A new year for your business", discount: "off", period: "for {months} months",
  plans: "On all paid plans", included: "Start, Business and Premium", choose: "Choose my plan", demo: "Explore Mangora",
  ribbon: ["Cash closing right", "Stock under control", "A lighter year ahead"],
  features: "The year turns. Your management keeps up.",
  featureCopy: "Sales, stock, pre-orders and finances in one place, from the first customer to closing the register. From Business up, customers also order through your public link, you get a notification and email alert, and WhatsApp is available with an optional automatic module. Start does not include the public link or WhatsApp.",
  demoTitle: "Behind a great year, an organized business.", pricingTitle: "Choose your plan. The new year comes with a discount.",
  pricingCopy: "{percent}% off Start, Business and Premium for {months} months, on top of the 7 days free with no card included in every plan. Public order/quote link and WhatsApp from Business up; Start does not include them. Enterprise conditions are agreed with sales.",
  closing: "Start the year with your business in order.", closingCopy: "Organize sales, stock and finances now and go through the year with your numbers in hand.",
  question: "How does the New Year offer work?", answer: "While the campaign is active, {percent}% off applies automatically to eligible subscriptions for {months} months, once per billing account. Regular prices apply afterwards. Cannot be combined with coupons. The discount applies to the monthly price and is separate from the 7 days free with no card included in Start, Business and Premium. Enterprise is agreed with sales.",
};
const es: NewYearCopy = {
  name: "Año Nuevo Mangora", occasion: "Un año nuevo para tu negocio", discount: "de descuento", period: "por {months} meses",
  plans: "En todos los planes de pago", included: "Start, Business y Premium", choose: "Elegir mi plan", demo: "Conocer Mangora",
  ribbon: ["Caja cerrando bien", "Inventario bajo control", "Un año que empieza ligero"],
  features: "El año cambia. La gestión acompaña.",
  featureCopy: "Ventas, inventario, encargos y finanzas en un solo lugar, desde la primera atención hasta el cierre de caja. Desde Business, tu cliente también pide por el enlace público, recibes aviso por notificación y correo y cuentas con WhatsApp, con módulo automático opcional. Start no incluye enlace público ni WhatsApp.",
  demoTitle: "Detrás de un gran año, un negocio organizado.", pricingTitle: "Elige el plan. El año nuevo ya viene con descuento.",
  pricingCopy: "{percent}% de descuento por {months} meses en Start, Business y Premium, además de los 7 días gratis sin tarjeta de todos los planes. Enlace público de pedidos/presupuestos y WhatsApp desde Business; Start no incluye esos recursos. Enterprise se acuerda con ventas.",
  closing: "Empieza el año con tu negocio en orden.", closingCopy: "Organiza ventas, inventario y finanzas ahora y atraviesa el año con los números claros.",
  question: "¿Cómo funciona la oferta de Año Nuevo?", answer: "Durante la campaña activa, el {percent}% de descuento se aplica automáticamente al contratar los planes elegibles por {months} meses, una vez por cuenta. Después vuelve el precio regular. No acumulable con cupones. El descuento es sobre la mensualidad y no se confunde con los 7 días gratis sin tarjeta, válidos para Start, Business y Premium. Enterprise se negocia con ventas.",
};
export function newYearContent(locale: Locale): NewYearCopy {
  return locale === "en-US" ? en : locale === "es-ES" ? es : pt;
}
