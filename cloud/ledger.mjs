import {restoreData} from './backup.mjs';
export const empty = () => ({accounts:[], categories:['Salário','Moradia','Alimentação','Transporte','Saúde','Outros'], entries:[], transfers:[], cards:[]});
export const money = cents => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);
export const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Bahia'}).format(new Date());
const check = (value,message) => {if(!value)throw new Error(message)};
const label = (value,max=160) => {check(typeof value==='string' && value.trim().length && value.trim().length<=max,'Informe um nome válido.');return value.trim()};
const cents = (value,zero=false) => {check(Number.isSafeInteger(value) && Math.abs(value)<=99999999999 && (zero || value>0),'Valor inválido.');return value};
const day = value => {check(typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && value>='1900-01-01' && value<='2199-12-31' && new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value,'Data inválida.');return value};
const count = (v,max) => {check(Number.isInteger(v)&&v>=1&&v<=max,'Quantidade fora do intervalo.');return v};
const id = () => crypto.randomUUID();
export function shift(date,months,dom=Number(date.slice(8))){
 const d=new Date(date.slice(0,7)+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+months);
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
 return d.toISOString().slice(0,7)+'-'+String(Math.min(dom,last)).padStart(2,'0');
}
export function balances(s,asOf=today()){
 const b=Object.fromEntries(s.accounts.map(a=>[a.id,a.initial]));
 for(const e of s.entries)if(e.paid && e.paid<=asOf)b[e.account]+=(e.kind==='income'?1:-1)*e.amount;
 for(const t of s.transfers)if(t.date<=asOf){b[t.from]-=t.amount;b[t.to]+=t.amount}
 return b;
}
export function forecast(s,until,now=today()){
 let balance=Object.values(balances(s,now)).reduce((a,b)=>a+b,0);
 const dates=new Map([[now,{income:0,expense:0}]]);
 for(const e of s.entries){if(e.paid || e.due>until)continue;const d=e.due<now?now:e.due;
 const v=dates.get(d)||{income:0,expense:0};v[e.kind]+=e.amount;dates.set(d,v)}
 return [...dates].sort(([a],[b])=>a.localeCompare(b)).map(([date,v])=>({date,...v,balance:balance+=v.income-v.expense}));
}
export function apply(original,cmd,now=today()){
 const s=structuredClone(original);
 const {op}=cmd;
 const account=k=>{check(s.accounts.some(a=>a.id===k),'Selecione uma conta.');return k};
 const cat=k=>{check(s.categories.includes(k),'Selecione uma categoria.');return k};
 const payment=k=>{day(k);check(k<=now,'A liquidação precisa ser hoje ou anterior.');return k};
 const findEntry=()=>{const e=s.entries.find(e=>e.id===cmd.id);check(e,'Lançamento inexistente.');return e};
 if(op==='restore')return restoreData(cmd.file);
 if(op==='goal'){(s.goals??=[]).push({id:id(),name:label(cmd.name),target:cents(cmd.target),deadline:day(cmd.deadline),contributions:[]})}
 else if(op==='contribute'){
  const goal=s.goals?.find(g=>g.id===cmd.goal);check(goal,'Meta inexistente.');
  goal.contributions.push({id:id(),amount:cents(cmd.amount),date:payment(cmd.date)});
 }
 else if(op==='budget'){
  check(typeof cmd.month==='string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(cmd.month),'Selecione um mês válido.');
  const category=cat(cmd.category),limit=cents(cmd.limit);
  const budgets=s.budgets??=[];const current=budgets.find(b=>b.month===cmd.month&&b.category===category);
  if(current)current.limit=limit;else budgets.push({month:cmd.month,category,limit});
 }
 else if(op==='account'){const name=label(cmd.name,80);check(!s.accounts.some(a=>a.name.toLowerCase()===name.toLowerCase()),'Conta já existente.');s.accounts.push({id:id(),name,initial:cents(cmd.initial,true)})}
 else if(op==='category'){const name=label(cmd.name,80);check(!s.categories.some(c=>c.toLowerCase()===name.toLowerCase()),'Categoria já existente.');s.categories.push(name)}
 else if(op==='transfer'){const from=account(cmd.from),to=account(cmd.to);check(from!==to,'Escolha contas diferentes.');s.transfers.push({id:id(),from,to,amount:cents(cmd.amount),date:payment(cmd.date)})}
 else if(op==='entry'||op==='edit'){
  const desc=label(cmd.desc),category=cat(cmd.category),amount=cents(cmd.amount),acc=account(cmd.account),due=day(cmd.due),ref=day(cmd.ref);
  check(['income','expense'].includes(cmd.kind),'Tipo inválido.');
  const base={desc,category,amount,kind:cmd.kind,account:acc};
  if(op==='entry'){
   const n=count(cmd.count??1,120),series=n>1?id():null;
   for(let i=0;i<n;i++)s.entries.push({...base,id:id(),due:shift(due,i),ref:shift(ref,i),paid:i===0&&cmd.paid?payment(cmd.paid):null,series,seq:i});
  }else{
   const e=findEntry();check(!e.card,'Edite uma compra pelo módulo de cartões.');
   const next=cmd.scope==='future'&&e.series?s.entries.filter(x=>x.series===e.series&&x.seq>e.seq&&!x.paid):[];
   for(const x of next){const offset=x.seq-e.seq;Object.assign(x,base,{due:shift(due,offset),ref:shift(ref,offset)})}
   Object.assign(e,base,{due,ref,paid:cmd.paid?payment(cmd.paid):null});
  }
 }else if(op==='delete'){const e=findEntry();check(!e.card,'Compra vinculada à fatura.');s.entries=s.entries.filter(x=>x.id!==e.id)}
 else if(op==='pay'){const e=findEntry();check(!e.paid&&!e.card,'Lançamento já liquidado ou vinculado à fatura.');e.paid=payment(cmd.date);e.account=account(cmd.account)}
 else if(op==='card'){s.cards.push({id:id(),name:label(cmd.name,80),limit:cents(cmd.limit),close:count(cmd.close,31),due:count(cmd.dayDue,31)})}
 else if(op==='purchase'){
  const c=s.cards.find(c=>c.id===cmd.card);check(c,'Selecione um cartão.');
  const total=cents(cmd.amount),n=count(cmd.count,120),date=payment(cmd.date),desc=label(cmd.desc),category=cat(cmd.category);
  check(total>=n,'Cada parcela precisa ter ao menos um centavo.');
  const used=s.entries.filter(e=>e.card===c.id&&!e.paid).reduce((a,e)=>a+e.amount,0);
  check(used+total<=c.limit,'A compra ultrapassa o limite disponível.');
  const close=shift(date,date>shift(date,0,c.close)?1:0,c.close);
  const due=shift(close,c.due<=c.close?1:0,c.due),purchase=id();
  for(let i=0;i<n;i++){
   const venc=shift(due,i,c.due);
   check(!s.entries.some(e=>e.card===c.id&&e.due===venc&&e.paid),'Uma das faturas já foi paga.');
   s.entries.push({id:id(),desc,kind:'expense',category,amount:Math.floor(total/n)+(i<total%n?1:0),ref:date,due:venc,paid:null,account:null,card:c.id,purchase,part:i+1,parts:n});
  }
 }else if(op==='invoice'){const group=s.entries.filter(e=>e.card===cmd.card&&e.due===cmd.due&&!e.paid);
  check(group.length,'Fatura já paga ou inexistente.');const date=payment(cmd.date),acc=account(cmd.account);for(const e of group){e.paid=date;e.account=acc}
 }else throw new Error('Operação desconhecida.');
 return s;
}
