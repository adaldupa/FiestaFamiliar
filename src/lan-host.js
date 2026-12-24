import {createServerClock} from './clock-sync.js';
// Solo el conductor importa este módulo. El código de control nunca llega a la TV.
export async function connectLAN(){let status;try{const r=await fetch('./api/status',{cache:'no-store'});if(!r.ok){if(sessionStorage.getItem('retos.lan.shared'))throw Error('Servidor Wi-Fi no disponible. Reabre el servidor y recarga para editar.');return null;}status=await r.json();if(status.mode!=='lan')return null;sessionStorage.setItem('retos.lan.shared','1');}catch(err){if(sessionStorage.getItem('retos.lan.shared'))throw Error('Servidor Wi-Fi no disponible. Se conserva la copia local en solo lectura. Reabre el servidor y recarga.');return null;}
 const fragment=new URLSearchParams(location.hash.slice(1));
 const scanned=fragment.get('control');
 if(scanned){
  // La clave del QR se conserva en esta pestaña, fuera de la barra de direcciones.
  fragment.delete('control');
  const rest=fragment.toString();
  history.replaceState(history.state,'',location.pathname+location.search+(rest?'#'+rest:''));
 }
 let token=scanned||sessionStorage.getItem('retos.lan.control')||'';
 if(!token||['127.0.0.1','localhost'].includes(location.hostname))try{const r=await fetch('./api/pairing',{cache:'no-store'});if(r.ok)token=(await r.json()).code;}catch{}if(token)sessionStorage.setItem('retos.lan.control',token);let revision=0;const clock=createServerClock();const request=async(method,body)=>{const sentAt=Date.now();const r=await fetch('./api/session',{method,cache:'no-store',headers:{Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});clock.sample(sentAt,Date.now(),r.headers.get('X-Server-Time'));let data;try{data=await r.json();}catch{throw Error('El servidor local no respondió correctamente.');}if(!r.ok){const err=Error(data.error||'No se pudo sincronizar.');err.status=r.status;throw err;}revision=Math.max(revision,data.revision);return data;};return {status,now:clock.now,privateFetch:path=>fetch(path,{cache:'no-store',headers:{Authorization:`Bearer ${token}`}}),get code(){return token;},get revision(){return revision;},authenticate:async code=>{token=code.trim();const data=await request('GET');sessionStorage.setItem('retos.lan.control',token);return data;},read:()=>request('GET'),write:state=>request('POST',{state,revision})};}
