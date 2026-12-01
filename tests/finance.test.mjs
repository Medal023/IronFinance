import test from 'node:test';
import assert from 'node:assert/strict';
import {toCents,totals,inMonth,localDay} from '../src/finance.mjs';
test('converte valores monetários exatamente',()=>{assert.equal(toCents('10,09'),1009);assert.equal(toCents('1.2'),120);assert.equal(toCents('0,01'),1)});
test('rejeita valores inválidos',()=>{for(const x of ['0','-5','1.001','abc','1e3','1.000,00',''])assert.throws(()=>toCents(x))});
test('separa liquidados de pendentes',()=>{assert.deepEqual(totals([{kind:'income',amount_cents:1000,status:'paid'},{kind:'expense',amount_cents:200,status:'paid'},{kind:'expense',amount_cents:300,status:'pending'},{kind:'income',amount_cents:400,status:'pending'}]),{income:1000,expense:200,balance:800,pending:300})});
test('filtra o mês de referência',()=>{assert.equal(inMonth([{due_date:'2026-12-01'},{due_date:'2026-11-30'}],'2026-12').length,1)});
test('data local não usa UTC',()=>{assert.equal(localDay(new Date(2026,11,1,23,59)), '2026-12-01')});
test('resultado negativo é permitido',()=>{assert.equal(totals([{kind:'expense',amount_cents:123,status:'paid'}]).balance,-123)});
