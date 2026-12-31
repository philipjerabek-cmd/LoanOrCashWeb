// Run: node tests.js   Checks the calculations against closed formulas.
const E=require('./engine.js');
let bad=0;const near=(n,a,b,e=1)=>{const ok=Math.abs(a-b)<=e;if(!ok)bad++;console.log(ok?'ok  ':'FAIL',n,a,b)};
const O=x=>({type:'annuity',name:'x',price:0,down:0,fee:0,rate:7.96,years:5,monthlyFee:0,balloon:0,refixYears:0,refixRate:0,deduct:false,deductRate:15,deductCap:150000,rent:0,buyout:0,payoff:0,earlyFee:0,grace:0,step:0,ratesText:'',save:0,saveRate:0,minPct:3,minAmt:0,keep:true,...x});
const A=x=>({share:100,growth:7,div:0,divTax:15,divMode:'reinvest',ter:0,entry:0,vol:0,rule3:true,own:[],...x});
const S=x=>({price:300000,discount:0,money:300000,endValue:150000,horizon:5,source:'income',taxRate:15,taxYears:3,taxLimit:100000,inflation:0,today:false,offers:[O()],assets:[A()],...x});
const run=s=>{const P=E.prepare(s);return{P,...E.compare(s,P)}};
const sum=a=>a.reduce((x,y)=>x+y,0),fv=(p,g,y)=>p*(1+g)**y,mr=g=>(1+g)**(1/12)-1;
// loans
let i=.0796/12,pay=300000*i/(1-(1+i)**-60);
let s=E.schedule(O(),300000,60);near('annuity',s.pay[1],pay,.01);near('ends at 0',s.bal[60],0,.01);near('RPSN',E.apr(s,300000),(1+i)**12-1,1e-6);
s=E.schedule(O({rate:0,years:3}),300000,60);near('0% instalment',s.pay[1],300000/36,.01);near('0% RPSN',E.apr(s,300000),0,1e-6);
near('lost discount RPSN > 0',E.apr(s,285000)>.03?1:0,1,0);
s=E.schedule(O({type:'linear'}),300000,60);near('linear interest',s.interest,300000*i*61/2,.1);
s=E.schedule(O({type:'bullet'}),300000,60);near('bullet pay',s.pay[7],300000*i,.01);near('bullet end',s.lump[60],300000,.01);
s=E.schedule(O({type:'balloon',balloon:90000}),300000,60);near('balloon end',s.lump[60],90000,.01);near('balloon RPSN',E.apr(s,300000),(1+i)**12-1,1e-6);
s=E.schedule(O({type:'mortgage',years:30,rate:5,refixYears:5,refixRate:7,deduct:true}),4e6,360);near('mortgage ends 0',s.bal[360],0,.1);near('refix changes pay',s.pay[61]>s.pay[60]?1:0,1,0);near('refund cap',s.refund[12],22500,.01);
s=E.schedule(O({payoff:24,earlyFee:1}),300000,60);near('early payoff',s.lump[24],E.schedule(O(),300000,60).bal[24]*1.01,.01);near('no pay after',s.pay[25],0,0);
// your rule: cash buyer invests nothing extra; instalments from income
let r=run(S());near('income rule',r.offers[0].adv[60],fv(300000,.07,5)-60*pay);near('cash holds nothing',r.cash.value[60],0,0);
// strict: contributions within the last 36 months carry tax, sales > 100k
let m=mr(.07),dep=0,tax=0;for(let k=1;k<=60;k++){const v=pay*(1+m)**(60-k);dep+=v;if(60-k<36)tax+=(v-pay)*.15}
near('strict',r.offers[0].strict[60],fv(300000,.07,5)-(dep-tax));
// instalments sold from investments: no extra money anywhere (gains taxed when sold early)
r=run(S({source:'pot',taxRate:0}));let pot=300000;for(let k=0;k<60;k++)pot=pot*(1+m)-pay;
const short=r.offers[0].r.oop.reduce((a,b)=>a+b,0);console.log('pot closed form',pot,'model',r.offers[0].adv[60],'topped up',short);
r=run(S({source:'pot',taxRate:0,assets:[A({growth:12})]}));pot=300000;for(let k=0;k<60;k++)pot=pot*(1+mr(.12))-pay;near('pot mode',r.offers[0].adv[60],pot);
// dividends: 4 % savings, 15 % tax
r=run(S({assets:[A({growth:0,div:4})]}));near('savings',r.offers[0].r.value[60],300000*(1+.034/12)**60);
r=run(S({assets:[A({growth:0,div:4,divMode:'aside'})]}));near('paid-out dividends',r.offers[0].r.value[60],300000*(1+.034*5));
r=run(S({assets:[A({growth:0,div:4,divMode:'loan'})]}));near('dividends pay loan',sum(r.offers[0].r.oop),60*pay-300000*.034*5);
// tax: 2-year horizon is taxed, 5-year is not
r=run(S({horizon:2,offers:[O({years:2})]}));near('tax <3y',r.offers[0].r.taxPaid,300000*(1.07**2-1)*.15);
r=run(S({assets:[A({rule3:false})]}));near('always taxed',r.offers[0].r.taxPaid,300000*(1.07**5-1)*.15);
// own projection, leftover cash, fees
r=run(S({assets:[A({own:[7,-20,15]})]}));near('own years',r.offers[0].r.value[60],300000*1.07*.8*1.15*1.07**2);
r=run(S({money:400000}));near('leftover cash invested',r.cash.value[60],fv(100000,.07,5));
r=run(S({assets:[A({ter:1,entry:2})]}));near('fund fees',r.offers[0].r.value[60],300000*.98*(1.07*.99)**5);
// lease: you do not own the item
r=run(S({offers:[O({type:'lease',rent:5000})]}));near('lease',r.offers[0].adv[60],fv(300000,.07,5)-300000-150000);
r=run(S({today:true,inflation:3,assets:[A({growth:3})]}));near("today's prices",r.offers[0].adv[60],(300000*1.03**5-60*pay)/1.03**5);
r=run(S({offers:[O({years:10})]}));const q=E.schedule(O({years:10}),300000,60);near('longer loan',r.offers[0].adv[60],fv(300000,.07,5)-60*q.pay[1]-q.bal[60]);
// break-even
let T=S(),P=E.prepare(T);near('break-even income',7+E.breakEven(T,P,0,'adv'),((60*pay/300000)**.2-1)*100,.01);
T=S({taxRate:0});near('break-even strict = RPSN',7+E.breakEven(T,P,0,'strict'),((1+i)**12-1)*100,.01);
// simulation: the average growth stays as entered, the middle is a little higher (rare crashes pull the average down)
T=S({assets:[A({vol:15})]});let z=E.simulate(T,P,4000)[0];console.log('win',z.win,'strict',z.winStrict);near('median',z.fan.at(-1).mid,fv(300000,.07,5)-60*pay,18000);
{const Z=E.worldMoves(),mean=v=>v.reduce((t,x)=>t+x,0)/v.length;near('moves average',mean(Z),0,1e-9);near('moves size',mean(Z.map(x=>x*x)),1,1e-9);const nx=E.futures(60),s=[];let low=0;for(let k=0;k<20000;k++){const f=nx().slice(1);s.push(f.reduce((t,x)=>t+x,0));low=Math.min(low,...f)}near('futures average',mean(s)/Math.sqrt(60),0,.03);near('worst real month appears',low<-4,true);
const sd=Math.sqrt(mean(s.map(x=>x*x))/60);console.log('spread of 5-year futures against independent months (1 = same)',sd.toFixed(3));near('average is uncertain too',sd>1&&sd<1.25,true)}
T=S({horizon:30,offers:[1,2,3,4,5,6].map(()=>O({type:'mortgage',years:30})),assets:[A({div:2,vol:15}),A(),A()]});P=E.prepare(T);let t0=Date.now();E.simulate(T,P,300);console.log('worst case ms',Date.now()-t0);
// net worth = investments + saved instalments + item - debt; and nobody gets more money than anybody else
for(const src of ['income','pot'])for(const o of [{},{type:'balloon',balloon:90000,down:40000},{type:'lease',rent:5000},{years:10,earlyFee:1},{type:'mortgage',deduct:true,rate:9}]){r=run(S({source:src,inflation:2,today:true,discount:5,taxAllow:500,offers:[O(o),O({rate:0,years:3})]}));for(const e of [r.cashEnd,...r.offers.map(x=>x.end)]){near('adds up a',e.inv+e.kept+e.item-e.owed,e.na,.01);near('adds up b',e.inv+e.grown+e.item-e.owed,e.nb,.01)}
near('same money for all',Math.max(...[r.cashEnd,...r.offers.map(x=>x.end)].map(e=>e.paid+e.kept*1.02**5))-Math.min(...[r.cashEnd,...r.offers.map(x=>x.end)].map(e=>e.paid+e.kept*1.02**5)),0,.01)}
r=run(S());near('net worth: loan',r.offers[0].end.nb,fv(300000,.07,5)+150000,.01);near('net worth: cash, kept',r.cashEnd.na,60*pay+150000,.01);
r=run(S({offers:[O(),O({rate:0,years:3})]}));near('a second loan does not change the first',r.offers[0].adv[60],fv(300000,.07,5)-60*pay,.01);
// tax allowance
{const g=(x,f)=>E.growPlan({...A(x)},{start:10000,monthly:0,years:1,taxRate:25,taxYears:0,taxLimit:0,inflation:0,...f},0).end.value;near('allowance on gains',g({growth:20},{taxAllow:500}),12000-1500*.25,.01);near('allowance covers interest',g({growth:0,div:4,divTax:25},{taxAllow:1000,allowAll:true}),10000*(1+.03/12)**12+100,2);near('allowance not for interest',g({growth:0,div:4,divTax:25},{taxAllow:1000}),10000*(1+.03/12)**12,.01)}
// short of the cash price: with 0 % return and a 0 % loan nobody can gain, so both results are 0
r=run(S({money:200000,offers:[O({rate:0,down:0})],assets:[A({growth:0})]}));near('short of cash, spent',r.offers[0].adv[60],0,.01);near('short of cash, invested',r.offers[0].strict[60],0,.01);
{const e=r.offers[0].r.value[60];near('keeps own money',e,200000)}
// breakdown: one stock and one savings part, each checked on its own
r=run(S({assets:[A({share:60}),A({share:40,growth:0,div:4,divMode:'aside'})]}));{const p=r.offers[0].end.parts;near('stock part earned',p[0].earned,180000*(1.07**5-1));near('savings part earned',p[1].earned,120000*.034*5);near('savings paid out',p[1].out,120000*.034*5);near('kept as cash',r.offers[0].end.aside,120000*.034*5);near('put in',p[0].put+p[1].put,300000)}
// the other loan kinds, against closed formulas
const K=(x,n=60)=>E.schedule(O(x),300000,n);
s=K({type:'flat'});near('flat instalment',s.pay[1],300000/60*(1+.0796*5),.01);near('flat interest',s.interest,300000*.0796*5,.01);near('flat ends 0',s.bal[60],0,.01);near('12 % flat for 3 years costs about 21 %',12*((1+E.apr(K({type:'flat',rate:12,years:3}),300000))**(1/12)-1)*100,21,.5);
s=K({type:'grace',grace:12});near('grace month',s.pay[12],300000*i,.01);near('after grace',s.pay[13],300000*i/(1-(1+i)**-48),.01);near('grace ends 0',s.bal[60],0,.01);
s=K({type:'growing',step:5});near('growing steps',s.pay[13]/s.pay[12],1.05,1e-9);near('growing ends 0',s.bal[60],0,.01);near('growing RPSN',E.apr(s,300000),(1+i)**12-1,1e-6);near('growing by 0 = fixed',K({type:'growing'}).pay[1],pay,.01);
s=K({type:'variable',ratesText:'7,96; 5; 9'});near('variable first year',s.pay[12],pay,.01);{const j=.05/12;near('variable second year',s.pay[13],s.bal[12]*j/(1-(1+j)**-48),.01)}near('last rate stays',s.pay[25],s.pay[60],.01);near('variable ends 0',s.bal[60],0,.01);
s=K({type:'bridge',years:10,refixYears:4,save:2000,saveRate:0,refixRate:3},120);near('bridge phase',s.pay[48],300000*i+2000,.01);{const j=.03/12;near('bridge loan',s.pay[49],204000*j/(1-(1+j)**-72),.01)}near('bridge ends 0',s.bal[120],0,.01);near('bridge debt minus savings',s.bal[24],300000-48000,.01);
s=K({type:'bridge',years:10,refixYears:9,save:10000,saveRate:0},120);near('savings pay everything',s.pay.slice(109).reduce((a,b)=>a+b,0),0,.01);
s=K({type:'card',minPct:3,rate:24},480);near('card first payment',s.pay[1],300000*(.02+.03),.01);near('card debt after 12',s.bal[12],300000*.97**12,.01);near('card leftover paid at 40 years',s.bal[480],0,.01);
s=K({type:'card',minPct:3,rate:24,minAmt:9000},480);near('card with lowest payment ends',s.N<480&&s.bal[s.N]<.01?1:0,1,0);
s=K({type:'finlease',balloon:90000});near('finance lease = balloon',s.pay[1],K({type:'balloon',balloon:90000}).pay[1],.001);near('finance lease buyout',s.lump[60],90000,.01);s=K({type:'finlease',balloon:90000,keep:false});near('returned: nothing at the end',s.lump[60],0,0);
r=run(S({offers:[O({type:'finlease',balloon:90000,keep:false})]}));near('returned finance lease',r.offers[0].adv[60],fv(300000,.07,5)-60*s.pay[1]-150000);
// every payment is the sum of its parts, and the whole loan gets repaid
for(const [k,x] of Object.entries({annuity:{},zero:{rate:0},linear:{},balloon:{balloon:9e4},bullet:{},grace:{grace:10},growing:{step:8},variable:{ratesText:'5;9'},flat:{},mortgage:{refixYears:2,refixRate:9},card:{minAmt:5000},finlease:{balloon:9e4},lease:{rent:5000,buyout:1000}}))for(const y of [{},{payoff:20,earlyFee:2},{down:5e4,monthlyFee:99}]){s=K({type:k,...x,...y},480);let w=0;s.pay.forEach((v,m)=>w=Math.max(w,Math.abs(v+s.lump[m]-s.ip[m]-s.pp[m]-s.fp[m]-s.sp[m])));near('parts '+k,w,0,.001);near('debt never negative '+k,Math.min(0,...s.debts),0,0);if(k!=='lease')near('repaid '+k,sum(s.pp),s.P,.01)}
// investment types: the formulas printed on the page
{const G=(x,f={})=>E.growPlan({...A(x)},{start:1000,monthly:0,years:10,taxRate:15,taxYears:3,taxLimit:100000,inflation:2,...f},f.runs||0),v=(x,f)=>G(x,f).end.value,c=(r,j=.15)=>(1+r*(1-j)/12)**120;
near('savings formula',v({growth:0,div:3}),1000*c(.03),.01);near('bond paid out',v({growth:0,div:4,divMode:'aside'}),1000+1000*.04*.85*10,.01);near('fund with fee',v({growth:7,ter:1.5}),1000*(1.07*.985)**10,.01);
near('dividend fund',v({growth:4,div:3,ter:.3}),1000*(1.04*.997)**10*c(.03),1);near('gold with buying fee',v({growth:4,entry:2}),980*1.04**10,.01);near('loans with losses',v({growth:-4,div:10}),1000*.96**10*c(.10),.5);
let g=G({growth:7,ter:1});near('return per year',g.ret,1.07*.99-1,1e-6);near('fees cost',g.end.fees,1000*(1.07**10-(1.07*.99)**10),.01);near('no tax after 3 years',g.end.tax,0,.01);near("today's value",g.real,g.end.value/1.02**10,.01);
g=G({growth:5},{taxYears:0,taxLimit:0});near('tax on the gain',g.end.tax,1000*(1.05**10-1)*.15,.01);g=G({growth:4,div:3});near('parts add up',g.end.put+g.end.growth+g.end.divs,g.end.value,.01);
g=G({growth:0,div:0},{monthly:100});near('monthly money',g.end.value,13000,.01);near('zero return',g.ret,0,1e-6);g=G({growth:7,vol:15},{runs:4000});near('middle of the futures',g.fan.at(-1).mid,1000*1.07**10,60);near('no swings, no loss',G({growth:3},{runs:10}).below,0,0);}
// other countries: no exemption at all, and one-year exemption
r=run(S({taxYears:0,taxLimit:0}));near('no exemption',r.offers[0].r.taxPaid,300000*(1.07**5-1)*.15);
r=run(S({taxYears:1,taxLimit:0,horizon:2,offers:[O({years:2})]}));near('1-year exemption',r.offers[0].r.taxPaid,0);
console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
