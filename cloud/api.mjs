import {apply,empty} from './ledger.mjs';
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});
export async function api(request,env){
 const owner=request.headers.get('oai-authenticated-user-id');
 if(!owner)return reply({error:'Entre novamente com o ChatGPT.'},401);
 if(!['GET','POST'].includes(request.method))return reply({},405);
 if(request.method==='POST' && request.headers.get('origin')!==new URL(request.url).origin)return reply({},403);
 const saved=await env.DB.prepare('SELECT revision,payload FROM ledgers WHERE owner_id=?').bind(owner).first();
 const state=saved?JSON.parse(saved.payload):empty(),revision=saved?.revision??0;
 if(request.method==='GET')return reply({state,revision});
 let next;
 try{
  const {command,version}=await request.json();
  if(version!==revision)return reply({error:'Os dados mudaram em outra sessão. Atualize e confira a operação.'},409);
  next=apply(state,command);
 }catch(e){return reply({error:e.message},400)}
 const payload=JSON.stringify(next);
 if(new TextEncoder().encode(payload).length>1800000)return reply({error:'Capacidade de registros desta versão atingida.'},413);
 const write=saved?env.DB.prepare('UPDATE ledgers SET revision=?,payload=? WHERE owner_id=? AND revision=?').bind(revision+1,payload,owner,revision):
 env.DB.prepare('INSERT OR IGNORE INTO ledgers(owner_id,revision,payload) VALUES(?,1,?)').bind(owner,payload);
 const result=await write.run();
 return result.meta.changes===1?reply({state:next,revision:revision+1}):reply({error:'Outra sessão salvou primeiro. Atualize e confira a operação.'},409);
}
