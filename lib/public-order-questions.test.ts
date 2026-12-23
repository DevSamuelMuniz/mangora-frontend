import {describe,expect,it} from "vitest";
import {applicablePublicQuestions,createQuoteRule,emptyQuestionScope,normalizePublicQuestions,preparePublicAnswers,questionAnswerValid,quoteHasReviewablePrice,quoteModeFor} from "./public-order-questions";
const cake={id:"cake",category:"Bolos de festa",name:"Bolo",price:.01,options:[]};
const pizza={id:"pizza",category:"Pizza",name:"Pizza",price:40,options:[]};
describe("structured questions and quote policy",()=>{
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
