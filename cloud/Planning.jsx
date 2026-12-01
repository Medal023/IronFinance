import React,{useState} from 'react';
import {money,today} from './ledger.mjs';
import {toCents} from '../src/finance.mjs';
import {backupOf,restoreData,budgetSpent} from './backup.mjs';
const br=date=>date.split('-').reverse().join('/');
export function Planning({state,month,busy,action,Form,Field,amt,date,options}){
 const budgets=(state.budgets??[]).filter(b=>b.month===month);
 return <><div className="grid2"><Form title="Orçamento por categoria" busy={busy} action={action('budget',f=>({...f,month,limit:toCents(f.limit)}))}>
 <p className="muted">Limite para {month.split('-').reverse().join('/')}. Salvar novamente atualiza o limite da categoria.</p>
 <Field name="category" label="Categoria" choices={options(state.categories)}/>{amt('limit','Limite mensal (R$)')}</Form>
 <Form title="Nova meta" busy={busy} action={action('goal',f=>({...f,target:toCents(f.target)}))}>
 <Field name="name" label="Nome da meta" maxLength={160}/>{amt('target','Valor-alvo (R$)')}{date('deadline','Prazo')}</Form></div>
 <section className="panel"><h2>Orçamento do mês</h2>{!budgets.length&&<p>Nenhum limite definido para este mês.</p>}
 {budgets.map(b=>{const used=budgetSpent(state,b),left=b.limit-used;return <article key={b.category}><h3>{b.category}</h3><p>Pago {money(used)} de {money(b.limit)} · <strong className={left<0?'negative':'positive'}>{left<0?'Acima do limite':'Disponível'} {money(Math.abs(left))}</strong></p><progress aria-label={b.category} max={b.limit} value={Math.min(used,b.limit)}/></article>})}</section>
 <section className="panel"><h2>Metas de economia</h2><p className="muted">Os aportes acompanham o valor reservado para cada objetivo. Os saldos das contas são mantidos pelos lançamentos e transferências.</p>{!state.goals?.length&&<p>Nenhuma meta cadastrada.</p>}
 {state.goals?.map(g=>{const total=g.contributions.reduce((a,c)=>a+c.amount,0);return <article key={g.id}><h3>{g.name}</h3><p>{money(total)} de {money(g.target)} · Prazo {br(g.deadline)} · {total>=g.target?'Meta atingida':'Faltam '+money(g.target-total)}</p><progress aria-label={g.name} value={Math.min(total,g.target)} max={g.target}/><details><summary>Aportes ({g.contributions.length})</summary>{g.contributions.map(c=><p key={c.id}>{br(c.date)} · {money(c.amount)}</p>)}<Form title="Registrar aporte" busy={busy} action={action('contribute',f=>({...f,goal:g.id,amount:toCents(f.amount)}))}>{amt()}{date('date','Data do aporte')}</Form></details></article>})}</section></>
}
export function Backup({state,save,busy,demo}){
 const [preview,P]=useState(null),[error,E]=useState('');
 function download(){
 const url=URL.createObjectURL(new Blob([JSON.stringify(backupOf(state),null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='IronFinance-'+(demo?'demonstracao-':'')+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 async function select(event){const file=event.target.files?.[0];event.target.value='';P(null);E('');if(!file)return;
 try{if(file.size>16000000)throw Error('Arquivo muito grande.');const data=JSON.parse(await file.text());restoreData(data);P(data)}catch{E('Arquivo inválido ou incompatível. Seus registros foram preservados.')}}
 return <section className="panel"><h2>Backup completo</h2><p>O arquivo JSON contém os dados financeiros em texto legível. Guarde-o em local privado.</p><button className="secondary" onClick={download}>Baixar backup</button><hr/><label>Selecionar backup para restaurar<input type="file" accept=".json,application/json" onChange={select} disabled={busy}/></label>
 {error&&<p role="alert">{error}</p>}{preview&&<div><h3>Conferir restauração</h3><p>{preview.state.accounts.length} conta(s), {preview.state.entries.length} lançamento(s), {preview.state.goals.length} meta(s) e {preview.state.budgets.length} orçamento(s).</p><p>A restauração substitui todos os registros {demo?'da demonstração':'da sua conta'}. Baixe uma cópia atual se quiser reverter.</p><div className="actions"><button disabled={busy} onClick={async()=>{if(await save({op:'restore',file:preview}))P(null)}}>Confirmar substituição</button><button className="secondary" disabled={busy} onClick={()=>P(null)}>Cancelar</button></div></div>}</section>
}
