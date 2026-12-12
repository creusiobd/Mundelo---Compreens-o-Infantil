import React,{useEffect,useRef,useState} from 'react';
import {careSnapshot,careLabels,childAliases,specialties,type CareSnapshot,type CarePort,type CareAction} from '../domain/syntheticCare';

export function SyntheticCareWorkspace({port,canCreate,onAccessFailure}:{port:CarePort;canCreate:boolean;onAccessFailure:()=>void}){
 const [data,setData]=useState<CareSnapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [alias,setAlias]=useState<string>(childAliases[0]),[age,setAge]=useState('24');
 const [target,setTarget]=useState('adulto-b@example.invalid'),[role,setRole]=useState('FAMILY_CAREGIVER'),[specialty,setSpecialty]=useState('PSYCHOLOGIST');
 const active=useRef(true),locked=useRef(false);
 useEffect(()=>{active.current=true;void reload();return()=>{active.current=false;};},[port]);
 async function refresh(){
  try{const next=careSnapshot.parse(await port.care('snapshot'));if(active.current)setData(next);return true;}
  catch{if(active.current){setData(null);setError('Não conseguimos confirmar o acesso ao espaço de cuidado. Revalide sua sessão antes de continuar.');onAccessFailure();}return false;}
 }
 async function reload(){
  if(locked.current)return;locked.current=true;setBusy(true);setError('');setMessage('');
  try{await refresh();}finally{locked.current=false;if(active.current)setBusy(false);}
 }
 async function act(action:CareAction,payload:Record<string,unknown>,success:string){
  if(locked.current)return;locked.current=true;setBusy(true);setError('');setMessage('');
  try{const result=await port.care(action,payload);if(!result||(result as {ok?:unknown}).ok!==true)throw Error('unconfirmed');const confirmed=await refresh();if(active.current&&confirmed)setMessage(success);}
  catch{if(active.current){setData(null);setError('A alteração não foi confirmada. Atualize o espaço para verificar o resultado antes de tentar novamente.');}}
  finally{locked.current=false;if(active.current)setBusy(false);}
 }
 return <section aria-labelledby="care-title" className="care-workspace" aria-busy={busy}>
  <h2 id="care-title">Crianças e rede de cuidado</h2>
  <p>Cadastre uma criança fictícia e construa sua rede de cuidado. Convites precisam ser aceitos pela outra conta.</p>
  <p className="adult-hint">Papéis e especialidades são simulações de teste; não comprovam responsabilidade legal ou habilitação profissional.</p>
  {error&&<p role="alert" className="adult-notice">{error}</p>}{message&&<p role="status" className="adult-success">{message}</p>}
  <button className="adult-secondary" disabled={busy} onClick={()=>void reload()}>Atualizar rede de cuidado</button>
  {data&&<>
   {canCreate&&<form onSubmit={e=>{e.preventDefault();void act('create_child',{alias,ageMonths:Number(age)},'Criança fictícia adicionada.');}}>
    <fieldset disabled={busy}><legend>Adicionar criança fictícia</legend>
     <label htmlFor="care-child-alias">Nome fictício</label><select id="care-child-alias" value={alias} onChange={e=>setAlias(e.target.value)}>{childAliases.map(x=><option key={x}>{x}</option>)}</select>
     <label htmlFor="care-child-age">Idade em meses</label><input id="care-child-age" type="number" required min="0" max="71" value={age} onChange={e=>setAge(e.target.value)}/>
     <button className="adult-primary" type="submit">Adicionar criança</button>
    </fieldset></form>}
   {data.invitations.length>0&&<section aria-label="Convites recebidos"><h3>Convites recebidos</h3>{data.invitations.map(inv=><div className="care-item" key={inv.id}>
    <p>{inv.inviterAlias} convidou você para acompanhar {inv.childAlias} como {careLabels[inv.specialty??inv.role]}.</p>
    <button disabled={busy} className="adult-primary" onClick={()=>void act('accept_invite',{invitationId:inv.id},'Convite aceito. O vínculo está ativo.')}>Aceitar convite para {inv.childAlias}</button>
   </div>)}</section>}
   {data.children.length===0&&<p>Nenhuma criança vinculada à sua conta. Adicione uma criança fictícia ou aceite um convite recebido.</p>}
   {data.children.map(child=><article key={child.id} className="care-item" aria-label={child.alias}>
    <h3>{child.alias}</h3><p>{child.ageMonths} meses · Seu vínculo: {careLabels[child.myRole]}</p>
    <h4>Pessoas que acompanham</h4><ul>{child.links.map(link=><li key={link.subjectId}>{link.alias} · {careLabels[link.specialty??link.role]}
     {child.myRole==='LEGAL_GUARDIAN'&&<button disabled={busy||(link.role==='LEGAL_GUARDIAN'&&child.links.filter(l=>l.role==='LEGAL_GUARDIAN').length===1)} className="adult-secondary" onClick={()=>void act('revoke_link',{childId:child.id,subjectId:link.subjectId},'Vínculo revogado. O próximo acesso dessa conta será revalidado.')} aria-label={`Revogar vínculo de ${link.alias} com ${child.alias}`}>Revogar vínculo</button>}
    </li>)}</ul><p className="adult-hint">A criança precisa manter pelo menos um responsável ativo.</p>
    {child.myRole==='LEGAL_GUARDIAN'&&<>
     <form onSubmit={e=>{e.preventDefault();void act('invite',{childId:child.id,targetEmail:target,role:target==='adulto-p@example.invalid'?'PROFESSIONAL':role,specialty:target==='adulto-p@example.invalid'?specialty:null},'Convite criado. A outra conta precisa entrar e aceitar.');}}>
      <fieldset disabled={busy}><legend>Convidar pessoa para {child.alias}</legend>
       <label htmlFor={'care-target-'+child.id}>Conta convidada</label><select id={'care-target-'+child.id} value={target} onChange={e=>setTarget(e.target.value)}>{['a','b','p'].map(x=><option key={x}>adulto-{x}@example.invalid</option>)}</select>
       {target==='adulto-p@example.invalid'?<><label htmlFor={'care-specialty-'+child.id}>Especialidade de teste</label><select id={'care-specialty-'+child.id} value={specialty} onChange={e=>setSpecialty(e.target.value)}>{specialties.map(x=><option key={x} value={x}>{careLabels[x]}</option>)}</select></>:<><label htmlFor={'care-role-'+child.id}>Vínculo de teste</label><select id={'care-role-'+child.id} value={role} onChange={e=>setRole(e.target.value)}><option value="FAMILY_CAREGIVER">Cuidador</option><option value="LEGAL_GUARDIAN">Responsável</option></select></>}
       <button className="adult-primary" type="submit">Criar convite</button>
      </fieldset></form>
     {child.pending.map(inv=><p key={inv.id}>Convite pendente para {inv.targetEmail} · {careLabels[inv.role]} <button disabled={busy} className="adult-secondary" onClick={()=>void act('cancel_invite',{childId:child.id,invitationId:inv.id},'Convite cancelado.')}>Cancelar convite</button></p>)}
    </>}
   </article>)}
  </>}
 </section>;
}
