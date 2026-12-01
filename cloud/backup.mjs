const valid=(test)=>{if(!test)throw Error('Backup inválido ou incompatível com esta versão.')};
const string=v=>typeof v==='string'&&v.trim().length>0&&v.length<=160;
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
const amount=v=>Number.isSafeInteger(v)&&v>0&&v<=99999999999;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const month=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const integer=(v,max)=>Number.isInteger(v)&&v>=1&&v<=max;
export const backupOf=state=>({application:'IronFinance',format:1,exported:new Date().toISOString(),state:{...state,goals:state.goals??[],budgets:state.budgets??[]}});
export function restoreData(file){
 valid(file?.application==='IronFinance'&&file.format===1);
 const s=file.state, keys=['accounts','categories','entries','transfers','cards','goals','budgets'];
 valid(s&&keys.every(k=>Array.isArray(s[k]))&&Object.keys(s).every(k=>keys.includes(k)));
 const ids=list=>{valid(list.every(x=>x&&uuid(x.id)));const set=new Set(list.map(x=>x.id));valid(set.size===list.length);return set};
 const accounts=ids(s.accounts),cards=ids(s.cards);ids(s.entries);ids(s.transfers);ids(s.goals);
 valid(s.categories.length&&s.categories.every(string)&&new Set(s.categories).size===s.categories.length);
 valid(s.accounts.every(a=>string(a.name)&&Number.isSafeInteger(a.initial)&&Math.abs(a.initial)<=99999999999));
 valid(s.cards.every(c=>string(c.name)&&amount(c.limit)&&integer(c.close,31)&&integer(c.due,31)));
 valid(s.transfers.every(t=>accounts.has(t.from)&&accounts.has(t.to)&&t.from!==t.to&&amount(t.amount)&&date(t.date)));
 for(const e of s.entries){
 valid(string(e.desc)&&s.categories.includes(e.category)&&['income','expense'].includes(e.kind)&&amount(e.amount)&&date(e.ref)&&date(e.due)&&(e.paid===null||date(e.paid)));
 if(e.card)valid(cards.has(e.card)&&e.kind==='expense'&&uuid(e.purchase)&&integer(e.parts,120)&&integer(e.part,e.parts)&&(e.paid?accounts.has(e.account):e.account===null));
 else valid(accounts.has(e.account)&&(e.series===null||uuid(e.series))&&Number.isInteger(e.seq)&&e.seq>=0&&e.seq<120);
 }
 for(const g of s.goals){valid(string(g.name)&&amount(g.target)&&date(g.deadline)&&Array.isArray(g.contributions));ids(g.contributions);valid(g.contributions.every(c=>amount(c.amount)&&date(c.date)))}
 valid(s.budgets.every(b=>month(b.month)&&s.categories.includes(b.category)&&amount(b.limit)));
 valid(new Set(s.budgets.map(b=>JSON.stringify([b.month,b.category]))).size===s.budgets.length);
 return structuredClone(s);
}
export function budgetSpent(state,budget){
 return state.entries.filter(e=>e.kind==='expense'&&e.category===budget.category&&e.paid?.slice(0,7)===budget.month).reduce((sum,e)=>sum+e.amount,0);
}
