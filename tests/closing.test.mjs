import test from 'node:test';
import assert from 'node:assert/strict';
import {annualClose} from '../cloud/closing.mjs';
const e=(kind,amount,due,paid,category='Outros')=>({kind,amount,due,paid,category,desc:'Teste'});
test('fechamento separa vencimento e liquidação na virada de ano',()=>{
 const rows=[e('expense',1200,'2025-12-28','2026-01-02'),e('income',10000,'2026-01-12','2026-01-12'),e('expense',300,'2026-01-05',null)];
 const jan=annualClose(rows,2026)[0];assert.equal(jan.net,8800);assert.equal(jan.openExpense,300);assert.equal(jan.settled,2);assert.equal(annualClose(rows,2025)[11].expense,0);
});
test('agrupa categorias sem incluir pendências e mantém meses vazios',()=>{
 const rows=[e('expense',200,'2026-02-02','2026-02-02','Casa'),e('expense',400,'2026-02-03','2026-02-03','Casa'),e('income',900,'2026-02-01',null)];
 const year=annualClose(rows,2026);assert.equal(year.length,12);assert.equal(year[0].open,0);assert.deepEqual(year[1].categories,[['Casa',600]]);assert.equal(year[1].openIncome,900);assert.equal(year[1].pending.length,1);
});
