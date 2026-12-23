"use client";

import { useState } from "react";
import { Plus, Search, Trash2, X } from "lucide-react";
import { useProducts } from "@/features/products/hooks/useProducts";
import { useServices } from "@/features/services/hooks/useServices";
import { useT } from "@/i18n/provider";
import { CONFECTIONERY_EVENT_TYPES } from "@/lib/public-order";
import { conditionOptions, createQuoteRule, emptyQuestionScope, newPublicQuestion, QUESTION_TYPES, QUOTE_QUESTION_ID } from "@/lib/public-order-questions";
import type { PublicOrderConfig, PublicOrderFulfillment, PublicOrderQuestion, PublicOrderQuestionScope, PublicOrderQuestionType } from "@/types/public-order";

const inputClass="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100";
const labelClass="block text-sm font-bold text-slate-700";
type CatalogItem = { id: string; name: string; category: string; active: boolean; sellableInPos?: boolean };
type Pick = { id: string; label: string; note?: string };
const toggled = (current: string[], id: string, limit: number) => current.includes(id) ? current.filter(value=>value!==id) : [...current,id].slice(0,limit);

function Choices({ choices, values, onChange, limit, groupLabel, bulk=false }: { choices: Pick[]; values:string[]; onChange:(values:string[])=>void; limit:number; groupLabel:string; bulk?:boolean }) {
  const t=useT();
  const [search,setSearch]=useState("");
  const matches=choices.filter(choice=>(choice.label+" "+(choice.note??"")).toLocaleLowerCase().includes(search.toLocaleLowerCase().trim()));
  const missing=values.filter(id=>!choices.some(choice=>choice.id===id));
  return <div className="mt-2 space-y-2">
    {choices.length>8 && <div className="relative"><Search className="pointer-events-none absolute left-3 top-3 size-5 text-slate-500" aria-hidden/><input aria-label={t("publicOrder.builder.search")} className={inputClass+" pl-10 pr-10"} value={search} onChange={event=>setSearch(event.target.value)} placeholder={t("publicOrder.builder.search")}/>{search&&<button type="button" aria-label={t("publicOrder.catalog.clearSearch")} onClick={()=>setSearch("")} className="absolute right-1 top-1 grid size-9 place-items-center rounded-lg hover:bg-slate-100"><X className="size-4"/></button>}</div>}
    {bulk&&search.trim()&&matches.length>0&&<button type="button" onClick={()=>onChange([...new Set([...values,...matches.map(item=>item.id)])].slice(0,limit))} className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50">{t("publicOrder.builder.selectResults")}</button>}
    <div role="group" aria-label={groupLabel} className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2">
      {matches.map(choice=><label key={choice.id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold hover:bg-slate-50"><input type="checkbox" checked={values.includes(choice.id)} disabled={!values.includes(choice.id)&&values.length>=limit} onChange={()=>onChange(toggled(values,choice.id,limit))} className="size-4 shrink-0 accent-orange-600"/><span className="min-w-0 break-words">{choice.label}{choice.note&&<small className="ml-1 text-xs font-medium text-slate-500">{choice.note}</small>}</span></label>)}
      {missing.map(id=><label key={id} className="flex min-h-10 items-center gap-2 px-2 py-1.5 text-sm"><input type="checkbox" checked onChange={()=>onChange(values.filter(v=>v!==id))} className="size-4 shrink-0 accent-orange-600"/><span className="min-w-0 break-all">{t("publicOrder.builder.unavailableItem")}: {id}</span></label>)}
      {!matches.length&&!missing.length&&<p className="p-2 text-sm text-slate-500">{t("publicOrder.catalog.noResults")}</p>}
    </div>
    <p className="text-xs font-semibold text-slate-500">{t("publicOrder.builder.selected",{count:values.length})}</p>
  </div>;
}

function ScopeEditor({ scope, onChange, items,label }: { scope: PublicOrderQuestionScope; onChange:(scope:PublicOrderQuestionScope)=>void; items:CatalogItem[]; label:string }) {
  const t=useT();
  const categories=[...new Set(items.map(item=>item.category).filter(Boolean))].sort();
  const dimension=scope.itemIds.length?"itemIds":scope.categories.length?"categories":scope.eventTypes.length?"eventTypes":"all";
  const [mode,setMode]=useState<"all"|"categories"|"itemIds"|"eventTypes">(dimension);
  const choices= mode==="categories" ? categories.map(category=>({id:category,label:category})) : mode==="itemIds" ? items.map(item=>({id:item.id,label:item.name,note:item.category})) : CONFECTIONERY_EVENT_TYPES.map(event=>({id:event.value,label:t(`publicOrder.event.${event.value}.label`)}));
  return <fieldset className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
    <legend className="px-1 text-xs font-bold text-slate-700">{label}</legend>
    <label className={labelClass}>{t("publicOrder.builder.scope")}
      <select className={inputClass+" mt-1"} value={mode} onChange={event=>{setMode(event.target.value as typeof mode);onChange(event.target.value==="all"?emptyQuestionScope():{...emptyQuestionScope(),[event.target.value]:[""]});}}>
        <option value="all">{t("publicOrder.builder.all")}</option><option value="categories">{t("publicOrder.builder.categories")}</option><option value="itemIds">{t("publicOrder.builder.products")}</option><option value="eventTypes">{t("publicOrder.builder.events")}</option>
      </select>
    </label>
    {mode!=="all"&&<Choices choices={choices} values={scope[mode].filter(Boolean)} limit={mode==="itemIds"?100:30} groupLabel={t("publicOrder.builder.scope")} onChange={selection=>onChange({...emptyQuestionScope(),[mode]:selection.length?selection:[""]})}/>}
    {mode!=="all"&&!scope[mode].some(Boolean)&&<p className="mt-2 text-xs font-semibold text-amber-800">{t("publicOrder.builder.scopeEmpty")}</p>}
  </fieldset>;
}

export default function PublicOrderBuilderSettings({ visibleItemIds, questions, cakeDetailItemIds, scheduleMode, fulfillmentOptions, onVisibleChange, onQuestionsChange, onCakeDetailChange, onScheduleModeChange, onFulfillmentOptionsChange }: {
  visibleItemIds:string[]|null; questions:PublicOrderQuestion[]; onVisibleChange:(ids:string[]|null)=>void; onQuestionsChange:(questions:PublicOrderQuestion[])=>void;
  cakeDetailItemIds:string[]|null; scheduleMode:NonNullable<PublicOrderConfig["scheduleMode"]>; fulfillmentOptions:PublicOrderFulfillment[]|null;
  onCakeDetailChange:(ids:string[]|null)=>void; onScheduleModeChange:(mode:NonNullable<PublicOrderConfig["scheduleMode"]>)=>void; onFulfillmentOptionsChange:(options:PublicOrderFulfillment[]|null)=>void;
}) {
  const t=useT();
  const scheduleLabels={AUTO:t("publicOrder.builder.scheduleAUTO"),OPTIONAL:t("publicOrder.builder.scheduleOPTIONAL"),REQUIRED:t("publicOrder.builder.scheduleREQUIRED"),HIDDEN:t("publicOrder.builder.scheduleHIDDEN")};
  const products=useProducts();
  const services=useServices();
  const items:CatalogItem[]=[...(products.data??[]),...(services.data??[])].sort((a,b)=>a.category.localeCompare(b.category)||a.name.localeCompare(b.name));
  const quote=questions.find(question=>question.id===QUOTE_QUESTION_ID);
  const custom=questions.filter(question=>question.id!==QUOTE_QUESTION_ID);
  const changeQuestion=(id:string, patch:Partial<PublicOrderQuestion>)=>onQuestionsChange(questions.map(question=>question.id===id?{...question,...patch}:question));
  const visibleChoices=items.map(item=>({id:item.id,label:item.name,note:item.category+(!item.active||item.sellableInPos===false?" · "+t("publicOrder.builder.inactive"):"")}));
  return <div className="space-y-4">
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-labelledby="public-catalog-visibility">
      <h3 id="public-catalog-visibility" className="text-base font-extrabold text-slate-950">{t("publicOrder.builder.catalogTitle")}</h3>
      <p className="mt-1 text-sm leading-5 text-slate-600">{t("publicOrder.builder.catalogHint")}</p>
      <div role="group" aria-label={t("publicOrder.builder.catalogTitle")} className="mt-3 grid gap-2 sm:grid-cols-2">
        <button type="button" aria-pressed={visibleItemIds===null} className={"min-h-11 rounded-xl border px-3 text-sm font-bold "+(visibleItemIds===null?"border-orange-500 bg-orange-50 text-orange-900":"border-slate-200 hover:bg-slate-50")} onClick={()=>onVisibleChange(null)}>{t("publicOrder.builder.showAll")}</button>
        <button type="button" aria-pressed={visibleItemIds!==null} className={"min-h-11 rounded-xl border px-3 text-sm font-bold "+(visibleItemIds!==null?"border-orange-500 bg-orange-50 text-orange-900":"border-slate-200 hover:bg-slate-50")} onClick={()=>{if(visibleItemIds===null)onVisibleChange([]);}}>{t("publicOrder.builder.showSelected")}</button>
      </div>
      {(products.isLoading||services.isLoading)&&<p role="status" className="mt-3 text-sm text-slate-600">{t("publicOrder.builder.loading")}</p>}
      {(products.isError||services.isError)&&<p role="alert" className="mt-3 text-sm font-bold text-red-700">{t("publicOrder.builder.loadError")}</p>}
      {visibleItemIds!==null&&<Choices bulk choices={visibleChoices} values={visibleItemIds} onChange={onVisibleChange} limit={500} groupLabel={t("publicOrder.builder.catalogTitle")}/>}
      {visibleItemIds!==null&&visibleItemIds.length===0&&<p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{t("publicOrder.builder.noneVisible")}</p>}
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-labelledby="public-flow">
      <h3 id="public-flow" className="text-base font-extrabold text-slate-950">{t("publicOrder.builder.flowTitle")}</h3>
      <p className="mt-1 text-sm leading-5 text-slate-600">{t("publicOrder.builder.flowHint")}</p>
      <label className={labelClass+" mt-4"}>{t("publicOrder.builder.templateLabel")}
        <select className={inputClass+" mt-1"} value={cakeDetailItemIds===null?"AUTO":"SELECTED"} onChange={event=>onCakeDetailChange(event.target.value==="AUTO"?null:[])}>
          <option value="AUTO">{t("publicOrder.builder.templateAuto")}</option>
          <option value="SELECTED">{t("publicOrder.builder.templateSelected")}</option>
        </select>
      </label>
      {cakeDetailItemIds!==null&&<>
        <p className="mt-2 text-xs text-slate-600">{t("publicOrder.builder.templateHint")}</p>
        <Choices choices={visibleChoices} values={cakeDetailItemIds} onChange={onCakeDetailChange} limit={500} groupLabel={t("publicOrder.builder.templateLabel")}/>
      </>}
      <label className={labelClass+" mt-4"}>{t("publicOrder.builder.scheduleLabel")}
        <select className={inputClass+" mt-1"} value={scheduleMode} onChange={event=>onScheduleModeChange(event.target.value as NonNullable<PublicOrderConfig["scheduleMode"]>)}>
          {(["AUTO","OPTIONAL","REQUIRED","HIDDEN"] as const).map(mode=><option key={mode} value={mode}>{scheduleLabels[mode]}</option>)}
        </select>
      </label>
      <p className="mt-1 text-xs text-slate-600">{t("publicOrder.builder.scheduleHint")}</p>
      <fieldset className="mt-4 rounded-xl border border-slate-200 p-3">
        <legend className="px-1 text-sm font-bold text-slate-700">{t("publicOrder.builder.fulfillmentLabel")}</legend>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={fulfillmentOptions===null} onChange={event=>onFulfillmentOptionsChange(event.target.checked?null:["DELIVERY","PICKUP"])} className="size-4 accent-orange-600"/>{t("publicOrder.builder.fulfillmentAuto")}</label>
        {fulfillmentOptions!==null&&<div className="mt-2 flex flex-wrap gap-3">
          {(["DELIVERY","PICKUP","ON_SITE"] as const).map(option=><label className="flex min-h-10 items-center gap-2 text-sm font-semibold" key={option}><input type="checkbox" checked={fulfillmentOptions.includes(option)} onChange={event=>onFulfillmentOptionsChange(event.target.checked?[...fulfillmentOptions,option]:fulfillmentOptions.filter(value=>value!==option))} className="size-4 accent-orange-600"/>{t(option==="DELIVERY"?"publicOrder.details.delivery":option==="PICKUP"?"publicOrder.details.pickup":"publicOrder.details.onSite")}</label>)}
        </div>}
        {fulfillmentOptions?.length===0&&<p className="text-xs font-semibold text-amber-800">{t("publicOrder.builder.scopeEmpty")}</p>}
      </fieldset>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-labelledby="public-quote-mode">
      <h3 id="public-quote-mode" className="text-base font-extrabold text-slate-950">{t("publicOrder.builder.quoteTitle")}</h3>
      <p className="mt-1 text-sm leading-5 text-slate-600">{t("publicOrder.builder.quoteHint")}</p>
      <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm font-bold text-slate-800"><input type="checkbox" checked={!!quote} onChange={event=>onQuestionsChange(event.target.checked?[...questions,createQuoteRule(t("publicOrder.builder.quoteTitle"))]:custom)} className="size-5 accent-orange-600"/>{t("publicOrder.builder.quoteEnable")}</label>
      {quote&&<ScopeEditor key={quote.id} scope={quote.appliesTo} items={items} label={t("publicOrder.builder.quoteTitle")} onChange={scope=>changeQuestion(quote.id,{appliesTo:scope})}/>}
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-labelledby="public-questions">
      <h3 id="public-questions" className="text-base font-extrabold text-slate-950">{t("publicOrder.builder.questionsTitle")}</h3>
      <p className="mt-1 text-sm leading-5 text-slate-600">{t("publicOrder.builder.questionsHint")}</p>
      <div className="mt-4 space-y-3">
        {custom.map((question,index)=><div key={question.id} className="rounded-xl border border-slate-200 p-3">
          <div className="flex items-center justify-between gap-2"><p className="text-sm font-extrabold text-slate-700">{t("publicOrder.builder.questionNumber",{number:index+1})}</p><button type="button" aria-label={t("publicOrder.owner.remove")+" "+(question.label||index+1)} onClick={()=>onQuestionsChange(questions.filter(q=>q.id!==question.id))} className="grid size-10 place-items-center rounded-lg text-red-700 hover:bg-red-50"><Trash2 className="size-4"/></button></div>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label className={labelClass}>{t("publicOrder.builder.questionLabel")}<input className={inputClass+" mt-1"} value={question.label} maxLength={200} onChange={event=>changeQuestion(question.id,{label:event.target.value})}/></label>
            <label className={labelClass}>{t("publicOrder.builder.questionType")}<select className={inputClass+" mt-1"} value={question.type} onChange={event=>changeQuestion(question.id,{type:event.target.value as PublicOrderQuestionType,options:[]})}>{QUESTION_TYPES.map(type=><option key={type} value={type}>{t(`publicOrder.builder.types.${type}`)}</option>)}</select></label>
            <label className={labelClass+" sm:col-span-2"}>{t("publicOrder.builder.help")}<input className={inputClass+" mt-1"} value={question.helpText??""} maxLength={300} onChange={event=>changeQuestion(question.id,{helpText:event.target.value})}/></label>
            {(question.type==="single"||question.type==="multi")&&<label className={labelClass+" sm:col-span-2"}>{t("publicOrder.builder.options")}<textarea rows={3} className="mt-1 w-full rounded-xl border border-slate-300 p-2 text-sm" value={question.options.join("\n")} onChange={event=>changeQuestion(question.id,{options:event.target.value.split("\n").slice(0,50)})}/></label>}
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm font-bold"><input type="checkbox" checked={question.required} onChange={event=>changeQuestion(question.id,{required:event.target.checked})} className="size-4 accent-orange-600"/>{t("publicOrder.builder.required")}</label>
          <ScopeEditor scope={question.appliesTo} items={items} label={question.label||t("publicOrder.builder.questionLabel")} onChange={scope=>changeQuestion(question.id,{appliesTo:scope})}/>
          <fieldset className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <legend className="px-1 text-xs font-bold text-slate-700">{t("publicOrder.builder.conditionTitle")}</legend>
            <label className={labelClass}>{t("publicOrder.builder.conditionParent")}
              <select className={inputClass+" mt-1"} value={question.showWhen?.questionId??""} onChange={event=>changeQuestion(question.id,{showWhen:event.target.value?{questionId:event.target.value,values:[]}:undefined})}>
                <option value="">{t("publicOrder.builder.conditionAlways")}</option>{question.showWhen&&!custom.slice(0,index).some(parent=>parent.id===question.showWhen?.questionId&&conditionOptions(parent).length>0)&&<option value={question.showWhen.questionId}>{t("publicOrder.builder.conditionMissing")}</option>}
                {custom.slice(0,index).filter(parent=>conditionOptions(parent).length>0).map(parent=><option key={parent.id} value={parent.id}>{parent.label||parent.id}</option>)}
              </select>
            </label>
            {question.showWhen&&<Choices groupLabel={t("publicOrder.builder.conditionValues")} limit={50} choices={(custom.find(parent=>parent.id===question.showWhen?.questionId)?conditionOptions(custom.find(parent=>parent.id===question.showWhen?.questionId)!):[]).map(value=>({id:value,label:value==="true"?t("publicOrder.builder.yes"):value==="false"?t("publicOrder.builder.no"):value}))} values={question.showWhen.values} onChange={values=>changeQuestion(question.id,{showWhen:{questionId:question.showWhen!.questionId,values}})}/>}
          </fieldset>
        </div>)}
      </div>
      <button type="button" disabled={questions.length>=50} onClick={()=>onQuestionsChange([...questions,newPublicQuestion()])} className="mt-3 flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"><Plus className="size-4"/>{t("publicOrder.builder.addQuestion")}</button>
    </section>
  </div>;
}
