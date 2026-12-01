import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import type {Session} from '@supabase/supabase-js';
import {supabase} from './supabase';
import {toCents,totals,localDay,inMonth,money} from './finance.mjs';
import type {Entry} from './finance.mjs';
import { Dashboard } from './dashboard';
import './style.css';
const demoRows:Entry[]=[
 {id:'demo1',description:'Salário mensal',kind:'income',category:'Salário',amount_cents:350000,due_date:localDay(),status:'paid'},
 {id:'demo2',description:'Aluguel',kind:'expense',category:'Moradia',amount_cents:90000,due_date:localDay().slice(0,7)+'-12',status:'paid'},
 {id:'demo3',description:'Internet residencial',kind:'expense',category:'Serviços',amount_cents:15000,due_date:localDay().slice(0,7)+'-25',status:'pending'}];
const blank=()=>({description:'',kind:'expense' as Entry['kind'],category:'Outros',amount:'',due_date:localDay(),status:'pending' as Entry['status']});
const sections = { overview: 'Visão geral', transactions: 'Lançamentos', calendar: 'Calendário', settings: 'Configurações' };
type Section = keyof typeof sections;
const firstOfNextMonth = (month: string) => {
 const [year, number] = month.split('-').map(Number);
 return localDay(new Date(year, number, 1));
};
function App(){
 const [section,setSection]=useState<Section>('overview'),[search,setSearch]=useState(''),[status,setStatus]=useState('all'),[kind,setKind]=useState('all');
 const [collapsed,setCollapsed]=useState(false);
 const [reset,setReset]=useState(false),[recovering,setRecovering]=useState(false);

 const [theme,setTheme]=useState(()=>localStorage.getItem('ironfinance-theme')==='light'?'light':'dark');
 const [session,setSession]=useState<Session|null>(null),[ready,setReady]=useState(!supabase),[demo,setDemo]=useState(!supabase);
 const [rows,setRows]=useState<Entry[]>(supabase?[]:demoRows),[month,setMonth]=useState(localDay().slice(0,7)),[form,setForm]=useState(blank),[editing,setEditing]=useState<string|null>(null);
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[register,setRegister]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false);
 useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('ironfinance-theme',theme)},[theme]);
 useEffect(()=>{if(!supabase)return;const client=supabase;let active=true;const {data:{subscription}}=client.auth.onAuthStateChange((event,s)=>{if(active){if(event==='PASSWORD_RECOVERY')setRecovering(true);setSession(s);setReady(true)}});client.auth.getSession().then(({data,error})=>{if(active){setSession(data.session);setReady(true);if(error)setError(error.message)}});return()=>{active=false;subscription.unsubscribe()}},[]);
 const uid=session?.user.id;
 useEffect(()=>{setEditing(null);setForm(blank());setError('');setMessage('');if(demo)setRows(demoRows)},[uid,demo]);
 useEffect(()=>{
  if(demo || !uid || !supabase)return;
  const client=supabase;
  let active=true;
  setLoading(true);
  setRows([]);
  void (async()=>{
   const entries:Entry[]=[];
   for(let offset=0;active;offset+=500){
    const {data,error}=await client.from('transactions').select('id,user_id,description,kind,category,amount_cents,due_date,status')
     .eq('user_id',uid).gte('due_date',month+'-01').lt('due_date',firstOfNextMonth(month))
     .order('due_date',{ascending:false}).order('id').range(offset,offset+499);
    if(!active)return;
    if(error){setError('Não foi possível carregar os lançamentos.');setLoading(false);return}
    entries.push(...data as Entry[]);
    if(data.length<500)break;
   }
   if(active){setRows(entries);setLoading(false)}
  })();
  return()=>{active=false};
 },[uid,demo,month]);
 const shown=inMonth(demo?rows:rows.filter(row=>row.user_id===uid),month),summary=totals(shown);
 const filtered=shown.filter(row=>(status==='all'||row.status===status)&&(kind==='all'||row.kind===kind)&&
  (row.description+' '+row.category).toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')));
 const pending=shown.filter(row=>row.status==='pending').sort((a,b)=>a.due_date.localeCompare(b.due_date));
 function exportCsv(){
  const quote=(value:string)=>'"'+(/^[\s]*[=+@-]/.test(value)?"'":"")+value.replaceAll('"','""')+'"';
  const lines=filtered.map(row=>[row.description,row.category,row.kind==='income'?'Receita':'Despesa',row.due_date,row.status==='paid'?'Liquidado':'Pendente',(row.amount_cents/100).toFixed(2).replace('.',',')].map(quote).join(';'));
  const url=URL.createObjectURL(new Blob(['\uFEFFDescrição;Categoria;Tipo;Data;Situação;Valor (BRL)\r\n'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=`IronFinance-${month}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 async function auth(e:React.FormEvent){e.preventDefault();if(!supabase)return;setBusy(true);setError('');setMessage('');try{
 if(reset){const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});if(error)throw error;setMessage('Se o e-mail estiver cadastrado, você receberá um link de recuperação.');return}
 if(recovering){const {error}=await supabase.auth.updateUser({password});if(error)throw error;setRecovering(false);setPassword('');setMessage('Senha atualizada.');return}
 const res=register?await supabase.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin+window.location.pathname}}):await supabase.auth.signInWithPassword({email,password});if(res.error)throw res.error;if(register&&!res.data.session)setMessage('Confira seu e-mail para confirmar o cadastro.');setPassword('')}catch(e){setError(e instanceof Error?e.message:'Falha na autenticação.')}finally{setBusy(false)}}
 async function save(e:React.FormEvent){e.preventDefault();setError('');setMessage('');setBusy(true);try{const payload={description:form.description.trim(),category:form.category.trim(),kind:form.kind,amount_cents:toCents(form.amount),due_date:form.due_date,status:form.status};if(!payload.description||!payload.category)throw new Error('Preencha descrição e categoria.');if(demo){const entry={...payload,id:editing||crypto.randomUUID()};setRows(old=>editing?old.map(r=>r.id===editing?entry:r):[entry,...old])}else{if(!supabase||!uid)throw new Error('Entre em sua conta.');const q=editing?supabase.from('transactions').update(payload).eq('id',editing).eq('user_id',uid):supabase.from('transactions').insert({...payload,user_id:uid});const {data,error}=await q.select().single();if(error)throw error;const entry=data as Entry;setRows(old=>editing?old.map(r=>r.id===editing?entry:r):[entry,...old])}setForm(blank());setEditing(null);setMonth(payload.due_date.slice(0,7));setMessage('Lançamento salvo.')}catch(e){setError(e instanceof Error?e.message:'Não foi possível salvar.')}finally{setBusy(false)}}
 async function remove(id:string){if(!window.confirm('Excluir este lançamento?'))return;setError('');setBusy(true);try{if(!demo){if(!supabase||!uid)throw new Error('Sessão inválida.');const {error}=await supabase.from('transactions').delete().eq('id',id).eq('user_id',uid);if(error)throw error}setRows(old=>old.filter(r=>r.id!==id));if(editing===id){setEditing(null);setForm(blank())}}catch(e){setError(e instanceof Error?e.message:'Falha ao excluir.')}finally{setBusy(false)}}
 function edit(row:Entry){setSection('transactions');setEditing(row.id);setForm({description:row.description,kind:row.kind,category:row.category,amount:(row.amount_cents/100).toFixed(2),due_date:row.due_date,status:row.status})}
 async function logout(){if(!supabase)return;setBusy(true);const {error}=await supabase.auth.signOut();setBusy(false);if(error)setError(error.message);else{setRows([]);setSession(null)}}
 const workspace=ready && !recovering && (demo || session);
 const toggleTheme=()=>setTheme(theme==='dark'?'light':'dark');
 return <div className={`shell ${collapsed?'collapsed':''} ${!workspace?'auth-shell':''}`}>
 {workspace&&<aside className="sidebar">
  <div className="brand"><span className="logo">IF</span><div><strong>IronFinance</strong><small>Controle financeiro</small></div></div>
  <nav aria-label="Menu principal">
   {(Object.keys(sections) as Section[]).map((key,index)=><button title={sections[key]} aria-label={sections[key]} aria-current={section===key?'page':undefined} key={key} onClick={()=>setSection(key)}><span aria-hidden="true">{['▦','≡','▤','⚙'][index]}</span><span>{sections[key]}</span></button>)}
  </nav>
  <button className="secondary collapse-toggle" aria-label={collapsed?'Expandir menu':'Recolher menu'} onClick={()=>setCollapsed(!collapsed)}>{collapsed?'▸':'Recolher menu'}</button>
 </aside>}
 <div className="content"><header><span>{workspace?sections[section]:'IronFinance'}</span><div className="actions"><button className="secondary" onClick={toggleTheme}>{theme==='dark'?'☀ Tema claro':'☾ Tema escuro'}</button>{session&&!demo&&<button className="secondary" disabled={busy} onClick={logout}>Sair</button>}</div></header><main>
 {!ready?<p>Carregando sessão…</p>:!workspace?<section className="panel login"><h1>{recovering?'Definir nova senha':reset?'Recuperar senha':register?'Criar conta':'Entrar'}</h1><p className="muted">Acesse seus lançamentos do IronFinance.</p><form onSubmit={auth}>
 {!recovering&&<label>E-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email"/></label>}
 {!reset&&<label>Senha<input type="password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} required autoComplete={register||recovering?'new-password':'current-password'}/></label>}
 <button disabled={busy}>{recovering?'Salvar nova senha':reset?'Enviar link':register?'Cadastrar':'Entrar'}</button></form>
 {!recovering&&<><button className="secondary" onClick={()=>{setRegister(!reset&&!register);setReset(false);setError('');setMessage('')}}>{reset||register?'Voltar para entrar':'Criar conta'}</button>
 {!reset&&!register&&<button className="secondary" onClick={()=>setReset(true)}>Esqueci a senha</button>}
 <button className="secondary" onClick={()=>{setDemo(true);setReset(false)}}>Explorar demonstração</button></>}</section>:<>
 {demo&&<div className="notice demo-banner"><span><strong>Modo demonstração</strong> · Dados fictícios. As alterações são descartadas ao recarregar.</span>{supabase&&<button className="secondary" onClick={()=>setDemo(false)}>Acessar conta</button>}</div>}
 <div className="heading"><div><h1>{sections[section]}</h1><p className="muted">{section==='overview'?'Acompanhe o resultado e os compromissos do mês.':section==='transactions'?'Registre, filtre e exporte suas movimentações.':section==='calendar'?'Consulte os lançamentos pendentes por vencimento.':'Gerencie a aparência e confira o modo de acesso.'}</p></div>
 {section!=='settings'&&<div className="actions"><label>Mês de referência<input type="month" value={month} onChange={e=>{if(e.target.value)setMonth(e.target.value)}} disabled={busy}/></label>{section==='overview'&&<button onClick={()=>{setForm(blank());setEditing(null);setSection('transactions')}}>＋ Novo lançamento</button>}</div>}</div>
 {section==='overview'&&<>
 <div className="metrics">{([{label:'Receitas recebidas',value:summary.income,cls:'positive'},{label:'Despesas pagas',value:summary.expense,cls:'negative'},{label:'Resultado do mês',value:summary.balance,cls:summary.balance<0?'negative':'accent'},{label:'Despesas pendentes',value:summary.pending,cls:'warning'}]).map(m=><article className="panel metric" key={m.label}><small>{m.label}</small><strong className={m.cls}>{loading?'—':money(m.value)}</strong></article>)}</div>
 {!loading&&<Dashboard rows={shown} month={month}/>}
 <section className="panel upcoming"><h2>Vencimentos do mês</h2>{pending.length?<ul>{pending.slice(0,5).map(row=><li key={row.id}><span>{row.due_date.split('-').reverse().join('/')} · {row.description}</span><strong>{money(row.amount_cents)}</strong></li>)}</ul>:<p className="muted">Nenhum lançamento pendente neste mês.</p>}</section>
 <p className="muted foot">O resultado mensal é a diferença entre as receitas e despesas liquidadas no período.</p></>}
 {section==='calendar'&&<section className="panel upcoming"><h2>Compromissos pendentes</h2>{pending.length?<ul>{pending.map(row=><li key={row.id}><div><strong>{row.description}</strong><small>{row.due_date.split('-').reverse().join('/')} · {row.kind==='income'?'Receita':'Despesa'}</small></div><div className="actions"><strong>{money(row.amount_cents)}</strong><button className="secondary" onClick={()=>edit(row)}>Editar</button></div></li>)}</ul>:<p className="empty">Nenhum lançamento pendente neste mês.</p>}</section>}
 {section==='settings'&&<section className="panel"><h2>Aparência</h2><p className="muted">Tema atual {theme==='dark'?'escuro':'claro'}</p><button className="secondary" onClick={toggleTheme}>Alternar tema</button><hr/><h2>Acesso</h2><p className="muted">{demo?(supabase?'Demonstração com dados temporários.':'Demonstração ativa. A sincronização depende da configuração do Supabase.') : session?.user.email}</p></section>}
 {section==='transactions'&&<div className="workspace"><section className="panel"><h2>{editing?'Editar lançamento':'Novo lançamento'}</h2><form onSubmit={save}><label>Descrição<input maxLength={160} required value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><div className="fields"><label>Tipo<select value={form.kind} onChange={e=>setForm({...form,kind:e.target.value as Entry['kind']})}><option value="income">Receita</option><option value="expense">Despesa</option></select></label><label>Valor (R$)<input required inputMode="decimal" placeholder="0,00" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></label></div><label>Categoria<input maxLength={80} required value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/></label><div className="fields"><label>Data de referência<input type="date" required value={form.due_date} onChange={e=>setForm({...form,due_date:e.target.value})}/></label><label>Situação<select value={form.status} onChange={e=>setForm({...form,status:e.target.value as Entry['status']})}><option value="pending">Pendente</option><option value="paid">Liquidado</option></select></label></div><button disabled={busy||loading}>{editing?'Salvar alterações':'Adicionar lançamento'}</button>{editing&&<button type="button" className="secondary" onClick={()=>{setEditing(null);setForm(blank())}}>Cancelar</button>}</form></section>
 <section className="panel history"><h2>Lançamentos do mês</h2><div className="filters"><label>Buscar<input placeholder="Descrição ou categoria" value={search} onChange={event=>setSearch(event.target.value)}/></label><label>Tipo<select value={kind} onChange={event=>setKind(event.target.value)}><option value="all">Todos</option><option value="income">Receita</option><option value="expense">Despesa</option></select></label><label>Situação<select value={status} onChange={event=>setStatus(event.target.value)}><option value="all">Todas</option><option value="paid">Liquidado</option><option value="pending">Pendente</option></select></label></div><div className="list-tools"><p className="muted">{filtered.length} registros</p><button className="secondary" disabled={!filtered.length||loading} onClick={exportCsv}>Exportar CSV</button></div>{loading?<p>Carregando dados…</p>:!filtered.length?<p className="empty">Nenhum lançamento corresponde aos filtros.</p>:<div className="table-wrap"><table><thead><tr><th>Descrição</th><th>Data</th><th>Valor</th><th>Situação</th><th>Ações</th></tr></thead><tbody>{[...filtered].sort((a,b)=>b.due_date.localeCompare(a.due_date)).map(r=><tr key={r.id}><td><strong>{r.description}</strong><small>{r.category}</small></td><td>{r.due_date.split('-').reverse().join('/')}</td><td className={r.kind==='income'?'positive':'negative'}>{r.kind==='income'?'+':'−'} {money(r.amount_cents)}</td><td>{r.status==='paid'?'Liquidado':'Pendente'}</td><td><div className="actions"><button className="secondary mini" disabled={busy} onClick={()=>edit(r)}>Editar</button><button className="secondary mini" disabled={busy} onClick={()=>remove(r.id)}>Excluir</button></div></td></tr>)}</tbody></table></div>}</section></div>}</>}
 {error&&<p role="alert" className="notice error">{error}</p>}{message&&<p role="status" className="notice">{message}</p>}</main><footer>IronFinance · v0.0.3</footer></div></div>
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
