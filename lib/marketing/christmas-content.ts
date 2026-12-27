import type { Locale } from "@/i18n/config";

const pt = {
  name: "Natal Mangora", gift: "Um presente para quem empreende",
  discount: "de desconto", period: "por {months} meses", plans: "Em todos os planos pagos",
  included: "Start, Business e Premium", choose: "Escolher meu plano", demo: "Conhecer o Mangora",
  ribbon: ["Seu caixa em ordem", "Seu estoque no controle", "Seu Natal mais leve"],
  features: "A correria fica no balcão. A gestão fica com o Mangora.",
  featureCopy: "Do primeiro presente vendido ao fechamento do dia, acompanhe vendas, estoque e encomendas em um só lugar. Do Business para cima, seu cliente também pede pelo link público e você é avisado por notificação e e-mail.",
  demoTitle: "Por trás de um bom Natal, uma operação organizada.",
  pricingTitle: "Escolha o plano. O presente já está incluído.",
  pricingCopy: "25% de desconto por 3 meses nos planos Start, Business e Premium, além dos 7 dias grátis sem cartão de todos os planos. Link público de pedido/orçamento e WhatsApp a partir do Business. Enterprise tem condições sob consulta.",
  closing: "Dê ao seu negócio um Natal com mais controle.",
  closingCopy: "Cuide das vendas, acompanhe o estoque e entre no próximo ano com a gestão em dia.",
  question: "Como funciona o presente de Natal?",
  answer: "Durante a campanha ativa, o desconto de {percent}% é aplicado automaticamente na contratação dos planos elegíveis por {months} meses, uma vez por conta de cobrança. Depois, volta o preço regular. Não acumula com cupons. O desconto é sobre a mensalidade e não se confunde com os 7 dias grátis sem cartão, que valem para Start, Business e Premium. Enterprise é negociado com o comercial.",
};
type ChristmasCopy = typeof pt;
const en: ChristmasCopy = {
  name: "Mangora Christmas", gift: "A gift for your business", discount: "off", period: "for {months} months",
  plans: "On all paid plans", included: "Start, Business and Premium", choose: "Choose my plan", demo: "Explore Mangora",
  ribbon: ["Keep your cash in order", "Stay on top of stock", "Enjoy a calmer Christmas"],
  features: "A busy counter. An organized business.", featureCopy: "From the first gift sold to closing time, follow sales, stock and pre-orders in one place. From Business up, customers also order through your public link and you get a notification and email alert.",
  demoTitle: "Behind a great Christmas, an organized business.", pricingTitle: "Choose your plan. Your gift is included.",
  pricingCopy: "25% off Start, Business and Premium for 3 months, on top of the 7 days free with no card included in every plan. Public order/quote link and WhatsApp from Business up. Enterprise conditions are agreed with sales.",
  closing: "Give your business more control this Christmas.", closingCopy: "Manage sales, follow stock and start the new year with your business in order.",
  question: "How does the Christmas gift work?", answer: "While the campaign is active, {percent}% off applies automatically to eligible subscriptions for {months} months, once per billing account. Regular prices apply afterwards. Cannot be combined with coupons. The discount applies to the monthly price and is separate from the 7 days free with no card included in Start, Business and Premium. Enterprise is agreed with sales.",
};
const es: ChristmasCopy = {
  name: "Navidad Mangora", gift: "Un regalo para tu negocio", discount: "de descuento", period: "por {months} meses",
  plans: "En todos los planes de pago", included: "Start, Business y Premium", choose: "Elegir mi plan", demo: "Conocer Mangora",
  ribbon: ["Tu caja en orden", "Tu inventario bajo control", "Una Navidad más tranquila"],
  features: "El movimiento queda en el mostrador. La gestión, en Mangora.", featureCopy: "Del primer regalo vendido al cierre del día, sigue ventas, inventario y encargos en un solo lugar. Desde Business, tu cliente también pide por el enlace público y recibes aviso por notificación y correo.",
  demoTitle: "Detrás de una gran Navidad, un negocio organizado.", pricingTitle: "Elige el plan. El regalo ya está incluido.",
  pricingCopy: "25% de descuento por 3 meses en Start, Business y Premium, además de los 7 días gratis sin tarjeta de todos los planes. Enlace público de pedidos/presupuestos y WhatsApp desde Business. Enterprise se acuerda con ventas.",
  closing: "Regala a tu negocio una Navidad con más control.", closingCopy: "Gestiona ventas, sigue el inventario y empieza el próximo año con tu negocio en orden.",
  question: "¿Cómo funciona el regalo de Navidad?", answer: "Durante la campaña activa, el {percent}% de descuento se aplica automáticamente al contratar los planes elegibles por {months} meses, una vez por cuenta. Después vuelve el precio regular. No acumulable con cupones. El descuento es sobre la mensualidad y no se confunde con los 7 días gratis sin tarjeta, válidos para Start, Business y Premium. Enterprise se negocia con ventas.",
};
export function christmasContent(locale: Locale): ChristmasCopy {
  return locale === "en-US" ? en : locale === "es-ES" ? es : pt;
}
