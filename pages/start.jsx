import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createClient} from '@supabase/supabase-js';
import App from '../cloud/App.jsx';
import {empty,apply} from '../cloud/ledger.mjs';
import config from './config.json';
import '../src/style.css';
const url=import.meta.env.VITE_SUPABASE_URL||config.url;
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||config.publishableKey;
const client=url&&key.startsWith('sb_publishable_')?createClient(url,key):null;
const redirect=location.origin+location.pathname;
function transport(uid){
 return async(_path,options={})=>{
  const {data,error}=await client.from('ironfinance_ledgers').select('state,revision').eq('owner',uid).maybeSingle();
  if(error)throw Error('Não foi possível consultar sua conta.');
  const state=data?.state??empty(),revision=data?.revision??0;
  if(options.method!=='POST')return Response.json({state,revision});
  const {version,command}=JSON.parse(options.body);
  const conflict=()=>Response.json({error:'Os dados mudaram em outra sessão. Confira a operação.'},{status:409});
  if(version!==revision)return conflict();
  const next=apply(state,command);
  const query=data?client.from('ironfinance_ledgers').update({state:next,revision:revision+1}).eq('owner',uid).eq('revision',revision):client.from('ironfinance_ledgers').insert({owner:uid,state:next,revision:1});
  const result=await query.select('revision').maybeSingle();
  if(result.error?.code==='23505'||(!result.error&&!result.data))return conflict();
  if(result.error)throw Error('Não foi possível gravar o lançamento.');
  return Response.json({state:next,revision:revision+1});
 };
}
function Portal(){
 const [session,S]=useState(null),[ready,R]=useState(!client),[mode,M]=useState('entrar'),[notice,N]=useState(''),[busy,B]=useState(false);
 useEffect(()=>{if(!client)return;const {data}=client.auth.onAuthStateChange((event,s)=>{S(s);R(true);if(event==='PASSWORD_RECOVERY')M('senha')});return()=>data.subscription.unsubscribe()},[]);
 if(!client)return <App offlineDemo request={async()=>Response.json({error:'Banco ainda não conectado.'},{status:503})}/>;
 if(!ready)return <p>Carregando sessão…</p>;
 if(session&&mode!=='senha')return <App key={session.user.id} request={transport(session.user.id)} onLogout={async()=>{const {error}=await client.auth.signOut();if(error)alert('Falha ao sair. Tente novamente.')}}/>;
 const titles={entrar:'Entrar',criar:'Criar conta',recuperar:'Recuperar acesso',senha:'Salvar nova senha'};
 async function submit(event){event.preventDefault();const form=event.currentTarget;const {email,password}=Object.fromEntries(new FormData(form));B(true);N('');
 try{const auth=client.auth;const res=mode==='senha'?await auth.updateUser({password}):mode==='recuperar'?await auth.resetPasswordForEmail(email,{redirectTo:redirect}):mode==='criar'?await auth.signUp({email,password,options:{emailRedirectTo:redirect}}):await auth.signInWithPassword({email,password});
 if(res.error)throw res.error;form.reset();if(mode==='senha')M('entrar');else if(mode!=='entrar')N('Verifique seu e-mail para continuar.');
 }catch(e){N(e.message)}finally{B(false)}}
 return <main><section className="panel login"><p>IronFinance</p><h1>{titles[mode]}</h1><form onSubmit={submit}>{mode!=='senha'&&<label>E-mail<input type="email" name="email" required/></label>}{mode!=='recuperar'&&<label>Senha<input type="password" name="password" minLength={8} required/></label>}<button disabled={busy}>{titles[mode]}</button></form>{mode!=='senha'&&Object.keys(titles).filter(x=>x!==mode&&x!=='senha').map(x=><button key={x} className="secondary" onClick={()=>{M(x);N('')}}>{titles[x]}</button>)}<p role="status">{notice}</p></section></main>
}
createRoot(document.getElementById('root')).render(<Portal/>);
