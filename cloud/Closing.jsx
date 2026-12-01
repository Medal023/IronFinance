import React,{useMemo,useState} from 'react';
import {annualClose} from './closing.mjs';
import {money,today} from './ledger.mjs';
const dateLabel=d=>d.split('-').reverse().join('/');
const monthLabel=d=>new Intl.DateTimeFormat('pt-BR',{month:'long',timeZone:'UTC'}).format(new Date(d+'-01T12:00:00Z'));
export function Closing({entries,month,selectMonth,openCalendar}){
 const year=Number(month.slice(0,4));
 const months=useMemo(()=>annualClose(entries,year),[entries,year]);
 const active=months[Number(month.slice(5))-1];
 const years=new Set([year,Number(today().slice(0,4))]);
 for(const e of entries){years.add(Number(e.due.slice(0,4)));if(e.paid)years.add(Number(e.paid.slice(0,4)))}
 const [type,setType]=useState('all');
 const pending=active.pending.filter(e=>type==='all'||type===e.kind);
 const sum=key=>months.reduce((n,r)=>n+r[key],0);
 return <><section className="panel"><div className="list-tools"><h2>Resumo anual</h2><label>Ano<select value={year} onChange={e=>selectMonth(e.target.value+month.slice(4))}>{[...years].sort((a,b)=>b-a).map(y=><option key={y}>{y}</option>)}</select></label></div>
 <p className="muted">Receitas e despesas seguem a data de liquidação. Os valores em aberto seguem o vencimento. Selecione um mês para conferir os detalhes.</p>
 <div className="table-wrap"><table><thead><tr>{['Mês','Receitas recebidas','Despesas pagas','Resultado','A receber','A pagar'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
 {months.map(m=><tr key={m.month}><th scope="row"><button className={month===m.month?'':'secondary'} aria-pressed={month===m.month} onClick={()=>selectMonth(m.month)}>{monthLabel(m.month)}</button></th>{['income','expense','net','openIncome','openExpense'].map(k=><td key={k}>{!m.settled&&!m.open?'—':money(m[k])}</td>)}</tr>)}</tbody><tfoot><tr><th scope="row">Total anual</th>{['income','expense','net','openIncome','openExpense'].map(k=><td key={k}><strong>{money(sum(k))}</strong></td>)}</tr></tfoot></table></div></section>
 <section className="panel"><h2>Fechamento de {monthLabel(month)} de {year}</h2>
 <p>{active.settled} lançamento(s) liquidado(s) · {active.open} em aberto</p>
 {active.income>0&&<p>As despesas pagas consumiram <strong>{(active.expense/active.income).toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:1})}</strong> da renda recebida.</p>}
 <h3>Gastos pagos por categoria</h3>{active.categories.length?<ul>{active.categories.map(([name,value])=><li key={name}>{name} · {money(value)}</li>)}</ul>:<p className="muted">Nenhuma despesa paga neste mês.</p>}
 <h3>Conferência de pendências</h3><label>Mostrar<select value={type} onChange={e=>setType(e.target.value)}><option value="all">Todas as pendências</option><option value="income">A receber</option><option value="expense">A pagar</option></select></label>
 {pending.length?<><div className="table-wrap"><table><thead><tr><th>Descrição</th><th>Vencimento</th><th>Tipo</th><th>Valor</th></tr></thead><tbody>{pending.map(e=><tr key={e.id}><td>{e.desc}</td><td>{dateLabel(e.due)}</td><td>{e.kind==='income'?'A receber':'A pagar'}</td><td>{money(e.amount)}</td></tr>)}</tbody></table></div><button onClick={openCalendar}>Abrir calendário do mês</button></>:<p className="muted">Nenhuma pendência para este filtro.</p>}
 </section></>
}
