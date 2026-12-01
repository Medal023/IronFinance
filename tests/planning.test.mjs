import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,empty,balances} from '../cloud/ledger.mjs';
import {budgetSpent,backupOf} from '../cloud/backup.mjs';
const now='2026-12-01',run=(state,cmd)=>apply(state,cmd,now);
function sample(){
 let s=run(empty(),{op:'account',name:'Carteira',initial:100000});
 return run(s,{op:'entry',desc:'Aluguel',category:'Moradia',kind:'expense',amount:40000,account:s.accounts[0].id,ref:'2026-11-28',due:'2026-11-30',paid:now});
}
test('limite usa mês de liquidação e atualiza a mesma categoria',()=>{
 let s=sample();const cmd={op:'budget',category:'Moradia',month:'2026-12',limit:50000};
 s=run(s,cmd);assert.equal(budgetSpent(s,s.budgets[0]),40000);
 s=run(s,{...cmd,limit:35000});assert.equal(s.budgets.length,1);assert.equal(s.budgets[0].limit,35000);
 assert.equal(budgetSpent(s,{...cmd,month:'2026-11'}),0);
});
test('aporte avança a meta sem alterar resultado ou saldo',()=>{
 let s=sample();const prior=balances(s,now);
 s=run(s,{op:'goal',name:'Reserva',target:200000,deadline:'2027-12-01'});
 s=run(s,{op:'contribute',goal:s.goals[0].id,amount:10000,date:now});
 assert.equal(s.goals[0].contributions[0].amount,10000);assert.deepEqual(balances(s,now),prior);assert.equal(s.entries.length,1);
});
test('backup restaura dados legados, cartões, compras, transferências, metas e orçamento',()=>{
 let s=sample();const legacy=backupOf(s);assert.deepEqual(run(empty(),{op:'restore',file:legacy}),legacy.state);
 s=run(s,{op:'account',name:'Banco',initial:0});
 s=run(s,{op:'transfer',from:s.accounts[0].id,to:s.accounts[1].id,amount:100,date:now});
 s=run(s,{op:'card',name:'Cartão',limit:10000,close:20,dayDue:2});
 s=run(s,{op:'purchase',card:s.cards[0].id,desc:'Compra',date:now,amount:3001,count:2,category:'Outros'});
 s=run(s,{op:'budget',category:'Outros',month:'2026-12',limit:20000});
 s=run(s,{op:'goal',name:'Reserva',target:20000,deadline:now});
 const file=JSON.parse(JSON.stringify(backupOf(s)));assert.deepEqual(run(empty(),{op:'restore',file}),s);
});
test('backup inválido não altera estado',()=>{
 const s=sample(),original=structuredClone(s);const file=backupOf(s);const invalid=structuredClone(file);invalid.state.entries[0].account='desconhecida';
 for(const f of [invalid,{}, {...file,format:2}])assert.throws(()=>run(s,{op:'restore',file:f}));
 assert.deepEqual(s,original);
});
