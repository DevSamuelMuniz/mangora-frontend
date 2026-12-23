import {describe,expect,it} from "vitest";
import {applicablePublicQuestions,createQuoteRule,emptyQuestionScope,normalizePublicQuestions,preparePublicAnswers,questionAnswerValid,quoteHasReviewablePrice,quoteModeFor,questionConditionsValid} from "./public-order-questions";
const cake={id:"cake",category:"Bolos de festa",name:"Bolo",price:.01,options:[]};
const pizza={id:"pizza",category:"Pizza",name:"Pizza",price:40,options:[]};
describe("structured questions and quote policy",()=>{
  it("matches product and category on the same item and supports dependent questions",()=>{
    const [parent,child,wrong]=normalizePublicQuestions([
      {id:"parent",label:"Topo?",type:"boolean",required:true,appliesTo:{itemIds:["cake"],categories:["Bolos de festa"]}},
      {id:"child",label:"Frase",type:"text",required:true,showWhen:{questionId:"parent",values:["true"]}},
      {id:"wrong",label:"Não se aplica",type:"text",required:true,appliesTo:{itemIds:["cake"],categories:["Pizza"]}}
    ]);
    expect(questionConditionsValid([parent,child,wrong])).toBe(true);
    expect(applicablePublicQuestions([parent,child,wrong],null,[cake,pizza],{parent:false}).map(q=>q.id)).toEqual(["parent"]);
    expect(applicablePublicQuestions([parent,child,wrong],null,[cake,pizza],{parent:true}).map(q=>q.id)).toEqual(["parent","child"]);
    expect(applicablePublicQuestions([parent,child,wrong],null,[pizza],{parent:true})).toEqual([]);
    expect(questionConditionsValid([child,parent])).toBe(false);
  });
  it("requires explicit quote configuration instead of guessing from symbolic price",()=>{
    expect(quoteModeFor([],null,[cake])).toBe(false);
    const rule=createQuoteRule("Orçamento",{...emptyQuestionScope(),itemIds:[cake.id]});
    expect(quoteModeFor([rule],null,[cake])).toBe(true);
    expect(quoteModeFor([rule],null,[pizza])).toBe(false);
    expect(applicablePublicQuestions([rule],null,[pizza])).toHaveLength(0);
  });
  it("disallows placeholder unit prices in mixed or multiplied quotes",()=>{
    expect(quoteHasReviewablePrice({total:100,items:[{unitPrice:.01},{unitPrice:99.99}]})).toBe(false);
    expect(quoteHasReviewablePrice({total:20,items:[{unitPrice:.01}]})).toBe(false);
    expect(quoteHasReviewablePrice({total:100,items:[{unitPrice:100}]})).toBe(true);
    expect(quoteHasReviewablePrice({total:100,items:[{unitPrice:100}],priceReviewPending:true})).toBe(false);
  });
  it("preserves false and selected typed answers, omits hidden and UI-only aliases",()=>{
    const [q]=normalizePublicQuestions([{id:"q-model",label:"Modelo",type:"single",required:true,options:["A","B"]}]);
    expect(questionAnswerValid(q,"B")).toBe(true);expect(questionAnswerValid(q,"C")).toBe(false);
    const answers=preparePublicAnswers({cakeFloors:"2",cakeSize:"20cm",fillings:"Chocolate",flavors:"Baunilha, Chocolate",wantsSweets:false},null,30,true,[q],{"q-model":"B","q-hidden":"discard"});
    expect(answers).toMatchObject({tiers:2,details:"20cm",filling:"Chocolate",flavors:["Baunilha","Chocolate"],wantsSweets:false,personalized:true,"q-model":"B"});
    expect(answers).not.toHaveProperty("cakeFloors");expect(answers).not.toHaveProperty("q-hidden");
  });
});
