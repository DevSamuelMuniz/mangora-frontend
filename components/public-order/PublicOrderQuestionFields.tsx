"use client";

import { useT } from "@/i18n/provider";
import { presentQuestionValue, questionAnswerValid } from "@/lib/public-order-questions";
import type { PublicOrderQuestion, PublicOrderQuestionAnswer } from "@/types/public-order";

const inputClass = "mt-2 min-h-12 w-full rounded-xl border border-[#193511]/25 bg-white px-3 py-2 text-base font-semibold text-[#193511] outline-none focus:border-[#F89E09] focus:ring-2 focus:ring-[#F89E09]/25";

export default function PublicOrderQuestionFields({ questions, values, onChange, showErrors=false }: { questions: PublicOrderQuestion[]; values:Record<string,unknown>; onChange:(id:string,value:PublicOrderQuestionAnswer)=>void; showErrors?:boolean }) {
  const t=useT();
  return <div className="mt-4 grid gap-4">
    {questions.map(question=>{
      const id="custom-question-"+question.id;
      const value=values[question.id];
      const invalid=showErrors&&!questionAnswerValid(question,value);
      const label=question.label+(question.required?" *":"");
      const helpId=id+"-help";
      const errorId=id+"-error";
      const describedBy=[question.helpText?helpId:null,invalid?errorId:null].filter(Boolean).join(" ")||undefined;
      const selection=Array.isArray(value)?value.filter((v):v is string=>typeof v==="string"):[];
      return <fieldset key={question.id} className="rounded-2xl border border-[#193511]/12 bg-white p-4">
        {question.type==="multi"||question.type==="boolean" ? <legend className="px-1 text-sm font-extrabold text-[#193511]">{label}</legend> : <label htmlFor={id} className="block text-sm font-extrabold text-[#193511]">{label}</label>}
        {question.helpText&&<p id={helpId} className="mt-1 text-sm text-[#42574a]">{question.helpText}</p>}
        {question.type==="single"?<select id={id} aria-required={question.required} aria-invalid={invalid} aria-describedby={describedBy} value={typeof value==="string"?value:""} onChange={event=>onChange(question.id,event.target.value)} className={inputClass}><option value="">{t("publicOrder.builder.choose")}</option>{question.options.map(option=><option key={option} value={option}>{option}</option>)}</select>
        :question.type==="multi"?<div className="mt-2 grid gap-2 sm:grid-cols-2">{question.options.map(option=><label key={option} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[#193511]/15 px-3 py-2 text-sm font-bold"><input type="checkbox" checked={selection.includes(option)} onChange={event=>onChange(question.id,event.target.checked?[...selection,option]:selection.filter(item=>item!==option))} className="size-4 accent-[#193511]" aria-describedby={describedBy}/>{option}</label>)}</div>
        :question.type==="boolean"?<div className="mt-2 flex flex-wrap gap-2">{[true,false].map(option=><label key={String(option)} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[#193511]/15 px-3 py-2 text-sm font-bold"><input type="radio" name={id} checked={value===option} onChange={()=>onChange(question.id,option)} className="size-4 accent-[#193511]" aria-describedby={describedBy}/>{presentQuestionValue(option,t("publicOrder.builder.yes"),t("publicOrder.builder.no"))}</label>)}</div>
        :<input id={id} type={question.type==="number"?"number":question.type==="date"?"date":"text"} step={question.type==="number"?"any":undefined} maxLength={question.type==="text"?1000:undefined} aria-required={question.required} aria-invalid={invalid} aria-describedby={describedBy} value={typeof value==="string"||typeof value==="number"?value:""} onChange={event=>onChange(question.id,question.type==="number"?(event.target.value===""?null:Number(event.target.value)):event.target.value)} className={inputClass}/>}
        {invalid&&<p id={errorId} className="mt-2 text-xs font-bold text-red-700">{t("publicOrder.builder.invalidAnswer")}</p>}
      </fieldset>;
    })}
  </div>;
}
