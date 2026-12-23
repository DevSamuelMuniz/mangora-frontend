"use client";

import { useT } from "@/i18n/provider";
import { presentQuestionValue, validInspirationUrl } from "@/lib/public-order-questions";
import type { PublicOrderQuestion } from "@/types/public-order";
import type { ScheduledOrder } from "@/types/scheduled-order";

export default function PublicQuoteAnswers({order,questions=[]}:{order:ScheduledOrder;questions?:PublicOrderQuestion[]}) {
  const t=useT();
  const answers=order.answers??order.publicAnswers??{};
  const keys:Record<string,string>={eventType:"event",guests:"guests",guestsCount:"guests",sweets:"sweets",tiers:"tiers",flavors:"flavors",filling:"filling",colors:"colors",theme:"theme",nameOnCake:"nameOnCake",childGender:"childGender",inspiration:"model",inspirationPhotoUrl:"photo",wantsSweets:"sweets",delivery:"delivery",details:"details"};
  const entries=Object.entries(answers).filter(([key,value])=>key!=="personalized"&&!(key==="guestsCount"&&answers.guests!=null)&&!(key==="sweets"&&answers.wantsSweets!=null)&&presentQuestionValue(value,"yes","no")!=="");
  if(!entries.length&&!order.needsHumanConversation)return null;
  return <section className="mt-3 rounded-xl border border-purple-200 bg-purple-50 p-3 text-sm" aria-label={t("publicOrder.quote.detailsTitle")}>
    <h3 className="font-black text-purple-950">{t("publicOrder.quote.detailsTitle")}</h3>
    {order.needsHumanConversation&&order.status==="QUOTE"&&<p className="mt-1 font-semibold text-purple-900">{t("publicOrder.quote.operatorHint")}</p>}
    <dl className="mt-2 grid gap-2 sm:grid-cols-2">{entries.map(([id,value])=>{
      const label=questions.find(question=>question.id===id)?.label??(keys[id]?t(`publicOrder.quote.fields.${keys[id]}`):id.startsWith("q-")?t("publicOrder.quote.customField"):id);
      const text=presentQuestionValue(value,t("publicOrder.builder.yes"),t("publicOrder.builder.no"));
      const validUrl=id==="inspirationPhotoUrl"&&validInspirationUrl(text)&&text.startsWith("https://");
      const event=id==="eventType"&&typeof value==="string"&&["KIT_SIMPLES","BATIZADO","ANIVERSARIO","CASAMENTO_PERSONALIZADO"].includes(value)?t(`publicOrder.event.${value}.label`):text;
      return <div key={id} className="min-w-0 rounded-lg bg-white/75 px-3 py-2"><dt className="text-xs font-bold text-purple-800">{label}</dt><dd className="mt-1 break-words font-semibold text-slate-950">{validUrl?<a href={text} target="_blank" rel="noreferrer noopener" className="break-all text-purple-800 underline">{t("publicOrder.quote.openPhoto")}</a>:event}</dd></div>;
    })}</dl>
  </section>;
}
