import type { PublicOrderItem, PublicOrderQuestion, PublicOrderQuestionScope, PublicOrderQuestionType, PublicOrderQuestionAnswer, PublicOrderAnswers } from "@/types/public-order";

export const QUOTE_QUESTION_ID = "personalized";
export const QUESTION_TYPES = ["text", "single", "multi", "number", "boolean", "date"] as const;
export const emptyQuestionScope = (): PublicOrderQuestionScope => ({ eventTypes: [], categories: [], itemIds: [] });
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/;
const builtIn = new Set(["eventType", "guests", "guestsCount", "tiers", "flavors", "filling", "colors", "theme", "nameOnCake", "childGender", "inspiration", "inspirationPhotoUrl", "sweets", "wantsSweets", "delivery", "personalized", "details"]);

function record(value: unknown): Record<string, unknown> { return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {}; }
function strings(value: unknown, limit: number, maxLength: number): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((entry): entry is string => typeof entry === "string").map(entry => entry.trim()).filter(Boolean).map(entry => entry.slice(0,maxLength)))].slice(0,limit) : [];
}

export function normalizePublicQuestions(raw: unknown): PublicOrderQuestion[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.slice(0,50).flatMap(value => {
    const data = record(value);
    const id = typeof data.id === "string" ? data.id : "";
    const label = typeof data.label === "string" ? data.label.trim() : "";
    const type = data.type as PublicOrderQuestionType;
    if (!idPattern.test(id) || seen.has(id) || !label || !QUESTION_TYPES.includes(type)) return [];
    seen.add(id);
    const applies = record(data.appliesTo);
    const dependency=record(data.showWhen);
    const showWhen=typeof dependency.questionId==="string"?{questionId:dependency.questionId,values:strings(dependency.values,50,120)}:undefined;
    return [{
      ...(showWhen?{showWhen}:{}),
      id,label:label.slice(0,200),type,required:data.required===true,
      options:strings(data.options,50,120),
      helpText:typeof data.helpText === "string" ? data.helpText.trim().slice(0,300)||null : null,
      appliesTo:{eventTypes:strings(applies.eventTypes,30,60),categories:strings(applies.categories,30,120),itemIds:strings(applies.itemIds,100,80)},
    }];
  });
}

const normalized = (value: string | null | undefined) => (value ?? "").trim().toLocaleLowerCase();
/** Both product and category must match the SAME selected catalog item. */
export function questionMatchesItems(question: PublicOrderQuestion, items: Pick<PublicOrderItem,"id"|"category">[]): boolean {
  const scope = question.appliesTo;
  if (!scope.categories.length && !scope.itemIds.length) return true;
  return items.some(item=>(!scope.categories.length || scope.categories.some(category=>normalized(category)===normalized(item.category)))
    && (!scope.itemIds.length || scope.itemIds.includes(item.id)));
}
export function questionApplies(question: PublicOrderQuestion, eventType: string | null, items: Pick<PublicOrderItem,"id"|"category">[]): boolean {
  return (!question.appliesTo.eventTypes.length || question.appliesTo.eventTypes.some(event=>normalized(event)===normalized(eventType)))
    && questionMatchesItems(question,items);
}
export function applicablePublicQuestions(questions: PublicOrderQuestion[], event: string | null, items: Pick<PublicOrderItem,"id"|"category">[], answers:Record<string,unknown>={}) {
  const active: PublicOrderQuestion[]=[];
  for(const question of questions) {
    if(!questionApplies(question,event,items)) continue;
    const condition=question.showWhen;
    if(condition) {
      if(!active.some(parent=>parent.id===condition.questionId)) continue;
      const answer=answers[condition.questionId];
      const values=Array.isArray(answer)?answer:[answer];
      if(!values.some(value=>value!=null&&condition.values.includes(String(value)))) continue;
    }
    active.push(question);
  }
  return active;
}
export function conditionOptions(question:PublicOrderQuestion):string[] {
  return question.type==="boolean"?["true","false"]:question.type==="single"||question.type==="multi"?question.options:[];
}
export function questionConditionsValid(questions:PublicOrderQuestion[]):boolean {
  return questions.every((q,index)=>{
    if(!q.showWhen) return true;
    const parent=questions.slice(0,index).find(item=>item.id===q.showWhen?.questionId);
    return q.id!==QUOTE_QUESTION_ID&&!!parent&&parent.id!==QUOTE_QUESTION_ID&&q.showWhen.values.length>0&&q.showWhen.values.every(value=>conditionOptions(parent).includes(value));
  });
}
export function quoteModeFor(questions: PublicOrderQuestion[], event: string | null, items: PublicOrderItem[]) {
  return questions.some(question => question.id === QUOTE_QUESTION_ID && question.type === "boolean" && question.required && questionApplies(question,event,items));
}
export const isBuiltInQuestion = (id: string) => builtIn.has(id);
export function createQuoteRule(label: string, scope: PublicOrderQuestionScope = emptyQuestionScope()): PublicOrderQuestion {
  return {id:QUOTE_QUESTION_ID,label,type:"boolean",required:true,options:[],helpText:null,appliesTo:scope};
}
export const newPublicQuestion = (): PublicOrderQuestion => ({id:"q-"+crypto.randomUUID(),label:"",type:"text",required:false,options:[],helpText:null,appliesTo:emptyQuestionScope()});
export function questionAnswerValid(question: PublicOrderQuestion, answer: unknown): boolean {
  const absent = answer === null || answer === undefined || (typeof answer === "string" && !answer.trim()) || (Array.isArray(answer) && !answer.length);
  if (absent) return !question.required;
  switch(question.type) {
    case "text": return typeof answer === "string" && answer.trim().length<=1000;
    case "number": return typeof answer === "number" && Number.isFinite(answer);
    case "boolean": return typeof answer === "boolean";
    case "single": return typeof answer === "string" && question.options.includes(answer);
    case "multi": return Array.isArray(answer) && answer.every(value => typeof value==="string" && question.options.includes(value));
    case "date": return typeof answer === "string" && /^\d{4}-\d{2}-\d{2}$/.test(answer) && !Number.isNaN(Date.parse(answer));
  }
}
export function questionConfigurationValid(question: PublicOrderQuestion): boolean {
  const scope=question.appliesTo;
  return idPattern.test(question.id) && Boolean(question.label.trim()) && question.label.length<=200
    && (question.helpText?.length??0)<=300 && QUESTION_TYPES.includes(question.type)
    && ((question.type!=="single" && question.type!=="multi") || (question.options.length>0 && question.options.length<=50 && question.options.every(option=>Boolean(option.trim()) && option.length<=120)))
    && scope.categories.length<=30 && scope.categories.every(v=>Boolean(v.trim())&&v.length<=120)
    && scope.eventTypes.length<=30 && scope.eventTypes.every(v=>Boolean(v.trim())&&v.length<=60)
    && scope.itemIds.length<=100 && scope.itemIds.every(v=>Boolean(v.trim())&&v.length<=80);
}
export function presentQuestionValue(value: unknown, yes: string, no: string): string {
  if (typeof value === "boolean") return value ? yes : no;
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.filter(entry => typeof entry==="string" || typeof entry==="number").join(", ");
  return "";
}
export function validInspirationUrl(value:string):boolean {
  if (!value.trim()) return true;
  try { const url=new URL(value.trim()); return url.protocol==="https:" && !url.username && !url.password && value.trim().length<=1000; } catch { return false; }
}

/** Convert the user-facing draft to the API's actual built-in answer contract.
 * UI-only aliases and answers belonging to de-selected products never go over the wire.
 */
export function preparePublicAnswers(draft: PublicOrderAnswers, eventType: string | null, guestsCount: number | null, quote: boolean, questions:PublicOrderQuestion[], custom:Record<string,PublicOrderQuestionAnswer>): Record<string, unknown> {
  const result:Record<string,unknown>={eventType,guestsCount};
  if (guestsCount!==null) result.guests=guestsCount;
  const text=(key:string,value:unknown) => { if(typeof value==="string" && value.trim()) result[key]=value.trim().slice(0,1000); };
  const tiers = typeof draft.cakeFloors==="string" ? Number(draft.cakeFloors) : NaN;
  if(Number.isInteger(tiers)&&tiers>0&&tiers<=100) result.tiers=tiers;
  if(draft.flavors?.trim()) result.flavors=draft.flavors.split(",").map(v=>v.trim()).filter(Boolean);
  text("filling",draft.fillings); text("theme",draft.colorsTheme); text("nameOnCake",draft.nameOnCake); text("childGender",draft.childGender); text("inspiration",draft.inspiration);
  if(draft.inspirationPhotoUrl && validInspirationUrl(draft.inspirationPhotoUrl)) text("inspirationPhotoUrl",draft.inspirationPhotoUrl);
  if(typeof draft.wantsSweets==="boolean"){result.wantsSweets=draft.wantsSweets;result.sweets=draft.wantsSweets;}
  const details=[draft.cakeSize,draft.professionalPreference,draft.deviceProblem].filter(v=>typeof v==="string"&&v.trim()).join(" · ");
  text("details",details);
  if(quote) result.personalized=true;
  for(const question of questions) {
    if(question.id===QUOTE_QUESTION_ID) continue;
    const value=custom[question.id];
    if(value!==undefined && value!==null && questionAnswerValid(question,value)) result[question.id]=typeof value==="string"?value.trim():value;
  }
  return result;
}

/** A custom quote can be reviewed only with an explicit non-placeholder amount.
 * Tiny (R$0.01) catalog reference prices are never real cake quotes.
 */
export function quoteHasReviewablePrice(order:{total:number;items:{unitPrice:number}[];priceReviewPending?:boolean}):boolean {
  return order.priceReviewPending!==true&&Number.isFinite(order.total)&&order.total>0.01&&order.items.length>0
    &&order.items.every(item=>Number.isFinite(item.unitPrice)&&item.unitPrice>0.01);
}

/** Called only when the customer advances or submits the wizard. */
export function validRequestedDate(value:string, requireFuture:boolean, now=Date.now()):boolean {
  const time=Date.parse(value);
  return Boolean(value)&&Number.isFinite(time)&&(!requireFuture||time>now);
}
