import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {api} from '../cloud/api.mjs';
import {apply,balances,empty,forecast} from '../cloud/ledger.mjs';
const now='2026-12-01';
const run=(s,cmd)=>apply(s,cmd,now);
const start=()=>run(empty(),{op:'account',name:'Banco',initial:10000});
const entry=(s,extra={})=>run(s,{op:'entry',desc:'Internet',category:'Outros',kind:'expense',account:s.accounts[0].id,amount:3000,ref:'2026-11-30',due:'2026-11-30',...extra});
test('transferência conserva o caixa e não cria receita ou despesa',()=>{
 let s=run(start(),{op:'account',name:'Carteira',initial:0});
 s=run(s,{op:'transfer',from:s.accounts[0].id,to:s.accounts[1].id,date:now,amount:3010});
 assert.deepEqual(Object.values(balances(s,now)),[6990,3010]);assert.equal(s.entries.length,0);
});
test('recorrência mensal preserva dia original e edita futuras pendentes',()=>{
 let s=entry(start(),{due:'2026-01-31',ref:'2026-01-31',count:3});
 assert.deepEqual(s.entries.map(e=>e.due),['2026-01-31','2026-02-28','2026-03-31']);
 const e=s.entries[0];s=run(s,{op:'edit',...e,scope:'future',amount:3400});assert.deepEqual(s.entries.map(e=>e.amount),[3400,3400,3400]);
 s=run(s,{op:'edit',...s.entries[1],scope:'one',amount:1234});assert.deepEqual(s.entries.map(e=>e.amount),[3400,1234,3400]);
});
test('baixa preserva competência e vencimento e movimenta caixa uma vez',()=>{
 let s=entry(start());const cmd={op:'pay',id:s.entries[0].id,date:now,account:s.accounts[0].id};
 s=run(s,cmd);assert.equal(s.entries[0].ref,'2026-11-30');assert.equal(s.entries[0].due,'2026-11-30');
 assert.deepEqual(Object.values(balances(s,'2026-11-30')),[10000]);assert.deepEqual(Object.values(balances(s,now)),[7000]);assert.throws(()=>run(s,cmd));
});
test('previsão incorpora vencidos e sinaliza insuficiência antes da renda',()=>{
 let s=entry(start(),{amount:12000});s=entry(s,{kind:'income',due:'2026-12-05',amount:5000});
 assert.deepEqual(forecast(s,'2026-12-05',now).map(r=>r.balance),[-2000,3000]);
});
test('parcelas, virada de fatura, limite e baixa sem duplicação',()=>{
 let s=run(start(),{op:'card',name:'Cartão A',limit:100000,close:20,dayDue:5});
 const buy={op:'purchase',card:s.cards[0].id,category:'Outros',desc:'Compra',amount:10001,count:3,date:'2026-11-21'};
 s=run(s,buy);assert.deepEqual(s.entries.map(e=>e.amount),[3334,3334,3333]);
 assert.deepEqual(s.entries.map(e=>e.due),['2027-01-05','2027-02-05','2027-03-05']);
 assert.throws(()=>run(s,{...buy,amount:90000}));const cmd={op:'invoice',card:buy.card,due:s.entries[0].due,date:now,account:s.accounts[0].id};
 s=run(s,cmd);assert.equal(s.entries.length,3);assert.deepEqual(Object.values(balances(s,now)),[6666]);assert.throws(()=>run(s,cmd));
});
test('categoria personalizada, valor inválido e referência a conta desconhecida',()=>{
 let s=run(start(),{op:'category',name:'Estudos'});assert.throws(()=>run(s,{op:'category',name:'estudos'}));assert.throws(()=>entry(s,{account:'outro'}));assert.throws(()=>entry(s,{amount:0}));assert.equal(entry(s,{category:'Estudos'}).entries[0].category,'Estudos');
});
test('API e SQLite: persistência por usuário, sessão ausente, origem e atualização concorrente',async()=>{
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../drizzle/0000_ledger.sql',import.meta.url),'utf8'));
 const env={DB:{prepare:sql=>({bind:(...args)=>({first:()=>db.prepare(sql).get(...args),run:()=>({meta:db.prepare(sql).run(...args)})})})}};
 const request=(owner,command,version=0,origin='https://test.local')=>api(new Request('https://test.local/api/ledger',{method:command?'POST':'GET',headers:{origin,...(owner?{'oai-authenticated-user-id':owner}:{})},body:command?JSON.stringify({version,command}):undefined}),env);
 const cmd={op:'account',name:'Principal',initial:30};
 assert.equal((await request(null,cmd)).status,401);assert.equal((await request('A',cmd,0,'https://other.local')).status,403);
 assert.equal((await request('A',cmd)).status,200);assert.equal((await request('A',cmd)).status,409);
 assert.equal((await (await request('A')).json()).state.accounts.length,1);
 assert.equal((await (await request('B')).json()).state.accounts.length,0);
 assert.equal((await request('B',{...cmd,name:'Outra',owner_id:'A'})).status,200);
 assert.equal((await (await request('A')).json()).state.accounts[0].name,'Principal');
 assert.equal((await request('A',{op:'category',name:'Nova'},1)).status,200);db.close();
});
