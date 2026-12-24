import {settleRewards,CHALLENGE_TRANSFERS,rewardSetup,challengeIndex,validateRewardDeck} from './reward-config.js';
import {teamCardAllowed} from './presentation-copy.js';
import {rewardSnapshot} from './closure-core.js';
// Dominio privado de los doce juegos. No importar en la TV.
const copy=x=>JSON.parse(JSON.stringify(x));
const need=(v,m)=>{if(!v)throw Error(m);};
const id=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`;
const active=s=>{const e=s.contest.events.find(e=>e.id===s.contest.activeEventId);need(e&&e.status!=='finished','No hay evento abierto.');const r=e.rounds.find(r=>r.id===e.activeRoundId);need(r?.full,'Esta ronda no usa los motores definitivos.');return {e,r,f:r.full};};
export const isFull=g=>g?.executionVersion===1;
export const left=(clock,now)=>clock.status==='running'?Math.max(0,clock.deadline-now):clock.remainingMs;
export const elapsed=(f,now)=>f.elapsedMs+(f.clock.status==='running'?Math.max(0,now-f.startedAt):0);
const audit=(e,r,type,data,now)=>{e.publicScreen='auto';e.audit.push({id:id(),eventId:e.id,roundId:r.id,type,at:new Date(now).toISOString(),detail:copy(data)});};
function shuffle(a,seed){let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);a=copy(a);for(let i=a.length-1;i>0;i--){h=(Math.imul(1664525,h)+1013904223)>>>0;const j=h%(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
export function initFull(e,r){
 const used=new Set(e.rounds.flatMap(x=>x.full?.usedCards||[]));const configurable=r.game.id==='roba-y-gana'?rewardSetup(e,r.game):null;
 r.full={...(configurable?{rewardSchema:configurable.rewardSchema,rewardAmounts:configurable.rewardAmounts}:{}),...(r.game.manualRevision===1?{manualRevision:1}:{}),version:1,mode:r.game.scoring.mode,simultaneous:r.game.executionMode==='simultaneous',clock:{durationMs:(r.game.seconds??3600)*1000,remainingMs:(r.game.seconds??3600)*1000,deadline:null,status:'idle'},elapsedMs:0,startedAt:null,usedCards:[],deck:shuffle(r.game.cards||[],`${r.seed}:bank`).filter(c=>!used.has(`${r.game.id}:${c.id}`)),cards:{},logs:[],results:{},pairs:{},target:null,estimates:{},choices:{},revealed:false,rewardDecisions:{},rewardCards:shuffle(configurable?.rewardCards||[{kind:'gift',amount:100},{kind:'gift',amount:75},{kind:'steal',amount:50},{kind:'steal',amount:25},{kind:'challenge',amount:100},{kind:'challenge',amount:50}],`${r.seed}:rewards`),challenges:['Canta un fragmento de una canción que el grupo conozca.','Representa un animal sin hablar para que tu equipo lo adivine.']};
}
function take(e,r,teamId){const f=r.full,c=f.deck.shift();f.cards[teamId]=c||null;if(c)f.usedCards.push(`${r.game.id}:${c.id}`);return c;}
export function prepareFull(s,now){const {e,r,f}=active(s);need(e.phase==='presenting_rules','Primero presenta las reglas.');
 if(r.game.requiredRepresentatives===2)for(const t of e.teams){if(r.representatives[t.id]===null)continue;const pair=f.pairs[t.id];need(Array.isArray(pair)&&pair.length===2&&new Set(pair).size===2&&pair.every(p=>t.members.includes(p))&&pair[0]===r.representatives[t.id],'Rebote requiere dos representantes distintos por equipo.');}
 if(r.game.cards?.length){need(f.deck.length>=Object.values(r.representatives).filter(Boolean).length,'No hay suficientes tarjetas sin repetir para los equipos participantes.');}
 for(const t of r.turns){if(t.representativeId===null){f.results[t.teamId]={completed:false,ms:null,hits:0};t.outcome={success:false,participated:false,points:0,manual:true,reason:'Participación voluntaria'};t.timer.status='finished';}else if(f.simultaneous&&r.game.cards?.length)take(e,r,t.teamId);}
 r.currentTeamId=f.simultaneous?null:r.turns.find(t=>t.representativeId)?.teamId;
 if(!f.simultaneous){need(r.currentTeamId,'No hay participantes.');take(e,r,r.currentTeamId);}
 if(f.manualRevision&&f.mode==='special')f.choiceOrder=[...e.teams].sort((a,b)=>{const sum=t=>e.ledger.filter(m=>m.status==='active'&&m.teamId===t.id).reduce((n,m)=>n+m.amount,0);return sum(b)-sum(a);}).filter(t=>r.representatives[t.id]!==null).map(t=>t.id);
 e.phase='preparing_challenge';audit(e,r,'full_prepared',{},now);
}
export function fullAction(s,action,data={},now=Date.now()){
 const {e,r,f}=active(s),phase=e.phase,team=e.teams.find(t=>t.id===data.teamId),clock=f.clock;
 const stage=(...ps)=>need(ps.includes(phase),'Acción fuera de etapa.');
 const playing=()=>{stage('timer_active');need(r.game.unlimited||left(clock,now)>0,'Se agotó el tiempo; finaliza la ejecución.');};
 if(action==='pairs'){stage('selecting_representatives','presenting_rules','selecting_game','game_selected');need(r.game.requiredRepresentatives===2,'Este juego usa un representante.');for(const t of e.teams){if(r.representatives[t.id]===null)continue;const pair=data.pairs[t.id];need(pair?.length===2&&new Set(pair).size===2&&pair.every(p=>t.members.includes(p))&&pair[0]===r.representatives[t.id],'Elige dos representantes distintos por equipo.');}f.pairs=copy(data.pairs);}
 else if(action==='start'){stage('preparing_challenge','timer_paused');if(f.mode==='closeness')need(Number.isInteger(f.target)&&f.target>=0,'Registra primero el valor real privado.');if(f.mode==='special')need(f.challenges.every(x=>typeof x==='string'&&x.trim()),'Define ambos retos.');clock.status='running';clock.deadline=now+clock.remainingMs;f.startedAt=now;e.phase='timer_active';}
 else if(action==='pause'){stage('timer_active');if(!r.game.unlimited&&left(clock,now)===0)return fullAction(s,'finish',{},now);f.elapsedMs=elapsed(f,now);clock.remainingMs=left(clock,now);clock.deadline=null;clock.status='paused';f.startedAt=null;e.phase='timer_paused';}
 else if(action==='target'){stage('preparing_challenge');need(f.mode==='closeness'&&Number.isInteger(data.value)&&data.value>=0,'Cantidad real: entero no negativo.');f.target=data.value;}
 else if(action==='challenges'){stage('preparing_challenge');need(f.mode==='special'&&Array.isArray(data.texts)&&data.texts.length===2&&data.texts.every(x=>typeof x==='string'&&x.trim().length&&x.length<=1000),'Define dos retos válidos.');f.challenges=copy(data.texts);}
 else if(action==='change-song'){stage('preparing_challenge');need(r.game.id==='tararea'&&team&&(f.simultaneous||r.currentTeamId===team.id)&&!f.results[team.id],'Solo puedes cambiar canciones antes de iniciar.');need(f.deck.length,'Banco agotado.');take(e,r,team.id);}
 else if(['correct','pass','infraction'].includes(action)){
 playing();need(f.mode==='hits'&&r.currentTeamId===data.teamId,'No es el turno de ese equipo.');const c=f.cards[data.teamId];need(c&&c.id===data.cardId,'La tarjeta ya cambió; no se duplicó el acierto.');if(action==='infraction')need(r.game.id==='palabras-prohibidas'&&data.confirmed===true,'Confirma la infracción de esta tarjeta.');f.logs.push({id:id(),teamId:data.teamId,cardId:c.id,action,at:new Date(now).toISOString()});take(e,r,data.teamId);
 }
 else if(action==='invalidate-card'){stage('timer_active','timer_paused','capturing_results');need(r.game.id==='palabras-prohibidas'&&data.confirmed===true&&typeof data.reason==='string'&&data.reason.trim(),'La infracción requiere confirmación y motivo.');const log=f.logs.find(x=>x.id===data.logId);need(log?.action==='correct'&&!log.voided,'Selecciona un acierto vigente.');log.voided=true;log.reason=data.reason;if(f.results[log.teamId])f.results[log.teamId].hits=f.logs.filter(x=>x.teamId===log.teamId&&x.action==='correct'&&!x.voided).length;if(phase==='capturing_results'){delete f.scoreOverride;applyCalculated(e,r);}}
 else if(action==='estimate'){playing();need(f.mode==='closeness'&&team&&Number.isInteger(data.value)&&data.value>=0,'Estimación: entero no negativo.');need(r.representatives[team.id]!==null,'Equipo no participante.');f.estimates[team.id]=data.value;}
 else if(action==='complete'||action==='bounce'){
 playing();need(f.simultaneous||r.currentTeamId===data.teamId,'No es el turno de ese equipo.');need(f.mode==='position'&&team&&r.representatives[team.id]!==null&&!f.results[team.id],'Resultado ya registrado o equipo no participante.');
 const hitCount=r.turns.find(t=>t.teamId===team.id);if(action==='bounce'){need(r.game.id==='rebote-imposible','Este juego no usa rebotes.');hitCount.bounces=(hitCount.bounces||0)+1;if(hitCount.bounces<3){audit(e,r,'bounce',{teamId:team.id,count:hitCount.bounces},now);return;}}
 else need(r.game.id!=='rebote-imposible','Registra tres rebotes válidos.');
 const ms=Math.max(0,Math.round(elapsed(f,now)));f.results[team.id]={completed:true,ms,hits:0};
 if(!f.simultaneous){audit(e,r,'full_complete',{teamId:team.id,ms},now);return fullAction(s,'finish',{},now);}
 }
 else if(action==='choose'){playing();need(f.mode==='special'&&team&&!f.revealed&&r.representatives[team.id]!==null,'Elección no disponible.');if(f.choiceOrder)need(f.choiceOrder.find(tid=>!Object.hasOwn(f.choices,tid))===team.id,'Espera el turno de elección según clasificación.');need(Number.isInteger(data.index)&&data.index>=0&&data.index<6,'Tarjeta inválida.');need(!Object.values(f.choices).includes(data.index)&&!Object.hasOwn(f.choices,team.id),'Tarjeta o equipo ya tiene elección.');f.choices[team.id]=data.index;}
 else if(action==='reveal'){playing();need(f.mode==='special'&&!f.revealed&&e.teams.every(t=>r.representatives[t.id]===null||Object.hasOwn(f.choices,t.id)),'Espera la elección de todos los equipos.');if(e.settings.closureVersion===1||f.choiceOrder){f.rewardSnapshot=rewardSnapshot(e);f.rewardPolicy=f.rewardSchema===2?'comeback-v2':'pre-reveal-ranking-v1';}f.revealed=true;if(f.choiceOrder&&f.rewardSchema!==2)for(const [tid,index] of Object.entries(f.choices))if(f.rewardCards[index].kind==='steal')f.rewardDecisions[tid]={targetId:f.rewardSnapshot.targets[tid]};}
 else if(action==='reward'){playing();need(f.mode==='special'&&f.revealed&&team&&Object.hasOwn(f.choices,team.id),'Primero revela las tarjetas.');const card=f.rewardCards[f.choices[team.id]];need(card.kind!=='gift'&&(f.rewardSchema!==2||card.kind==='challenge'),'Este premio es automático.');if(card.kind==='steal'&&f.rewardPolicy)data.targetId=f.rewardSnapshot.targets[team.id];if(card.kind==='steal')need(e.teams.some(t=>t.id===data.targetId&&t.id!==team.id),'Selecciona otro equipo como víctima.');else need(typeof data.success==='boolean','Confirma el resultado del reto.');f.rewardDecisions[team.id]=card.kind==='steal'?{targetId:data.targetId}:{success:data.success};}
 else if(action==='correct-reward'){stage('capturing_results');need(f.mode==='special'&&team&&typeof data.reason==='string'&&data.reason.trim(),'La corrección necesita equipo y motivo.');const c=f.rewardCards[f.choices[team.id]];need(c&&c.kind!=='gift'&&(f.rewardSchema!==2||c.kind==='challenge'),'Selecciona un reto editable.');if(c.kind==='steal'&&f.rewardPolicy)data.targetId=f.rewardSnapshot.targets[team.id];if(c.kind==='steal')need(e.teams.some(t=>t.id===data.targetId&&t.id!==team.id),'Víctima inválida.');else need(typeof data.success==='boolean','Resultado inválido.');f.rewardDecisions[team.id]=c.kind==='steal'?{targetId:data.targetId}:{success:data.success};delete f.scoreOverride;applyCalculated(e,r);}
 else if(action==='finish'){
 stage('timer_active','timer_paused','preparing_challenge');
 if(f.mode==='special')need(f.revealed&&e.teams.every(t=>!Object.hasOwn(f.choices,t.id)||f.rewardCards[f.choices[t.id]].kind==='gift'||(f.rewardSchema===2&&f.rewardCards[f.choices[t.id]].kind==='steal')||f.rewardDecisions[t.id]),'Revela y resuelve todos los robos y retos.');
 if(f.mode==='closeness')need(f.target!==null&&e.teams.every(t=>r.representatives[t.id]===null||Object.hasOwn(f.estimates,t.id)),'Faltan estimaciones o valor real.');
 f.elapsedMs=elapsed(f,now);clock.remainingMs=left(clock,now);clock.deadline=null;clock.status='finished';f.startedAt=null;
 if(!f.simultaneous){const tid=r.currentTeamId;need(tid,'No hay turno activo.');if(f.mode==='hits')f.results[tid]={completed:true,ms:null,hits:f.logs.filter(x=>x.teamId===tid&&x.action==='correct'&&!x.voided).length};else f.results[tid]??={completed:false,ms:null,hits:0};const next=r.turns.find(t=>t.representativeId!==null&&!f.results[t.teamId]);r.currentTeamId=next?.teamId||null;if(next){clock.remainingMs=clock.durationMs;clock.status='idle';f.elapsedMs=0;take(e,r,next.teamId);e.phase='preparing_challenge';audit(e,r,'full_turn_finished',{teamId:tid},now);return;}}
 r.currentTeamId=null;applyCalculated(e,r);e.phase='capturing_results';
 }
 else if(action==='correct-result'){
 stage('capturing_results');need(f.mode!=='special'&&team&&typeof data.reason==='string'&&data.reason.trim(),'Indica equipo y motivo; los premios se corrigen antes de finalizar.');
 need(r.representatives[team.id]!==null,'Equipo no participante.');if(f.mode==='closeness'){need(Number.isInteger(data.value)&&data.value>=0,'Estimación inválida.');f.estimates[team.id]=data.value;}
 else if(f.mode==='position'){need(data.ms===null||Number.isInteger(data.ms)&&data.ms>=0&&(r.game.unlimited||data.ms<=clock.durationMs),'Tiempo inválido.');f.results[team.id]={completed:data.ms!==null,ms:data.ms,hits:0};}
 else {need(Number.isInteger(data.value)&&data.value>=0,'Aciertos inválidos.');f.results[team.id].hits=data.value;f.results[team.id].corrected=true;}
 delete f.scoreOverride;applyCalculated(e,r);
 }
 else throw Error('Control desconocido.');
 audit(e,r,`full_${action}`,data,now);
}
export function calculateFull(e,r){
 const f=r.full,rows={},eligible=e.teams.filter(t=>r.representatives[t.id]!==null);const values={};
 if(f.scoreOverride)return copy(f.scoreOverride.points);
 if(f.mode==='special'){
 if(f.rewardSchema===2){
  need(f.revealed&&f.rewardPolicy==='comeback-v2','Falta revelar las tarjetas.');
  const result=settleRewards(f,e.teams.map(t=>t.id));
  need(result,'Falta validar un reto.');
  return result.points;
 }
 if(f.rewardPolicy){const before=f.rewardSnapshot.balances,balances=copy(before),available=copy(before);for(const t of eligible){const c=f.rewardCards[f.choices[t.id]];need(c&&f.revealed,'Falta revelar elecciones.');if(c.kind==='gift')balances[t.id]+=c.amount;if(c.kind==='challenge'){need(typeof f.rewardDecisions[t.id]?.success==='boolean','Reto pendiente.');if(f.rewardDecisions[t.id].success)balances[t.id]+=c.amount;}}for(const t of eligible){const c=f.rewardCards[f.choices[t.id]];if(c.kind==='steal'){const target=f.rewardSnapshot.targets[t.id];need(f.rewardDecisions[t.id]?.targetId===target,'Robo pendiente según clasificación.');const amount=Math.min(c.amount,Math.max(0,available[target]));available[target]-=amount;balances[target]-=amount;balances[t.id]+=amount;}}return Object.fromEntries(e.teams.map(t=>[t.id,balances[t.id]-before[t.id]]));}
 const balances=Object.fromEntries(e.teams.map(t=>[t.id,e.ledger.filter(m=>m.status==='active'&&m.teamId===t.id&&m.roundId!==r.id).reduce((n,m)=>n+m.amount,0)]));const before=copy(balances);
 // Premios primero; robos después, siguiendo el orden público de equipos.
 for(const t of eligible){const c=f.rewardCards[f.choices[t.id]];need(c&&f.revealed,'Falta revelar elecciones.');if(c.kind==='gift')balances[t.id]+=c.amount;if(c.kind==='challenge'){need(typeof f.rewardDecisions[t.id]?.success==='boolean','Reto pendiente.');if(f.rewardDecisions[t.id].success)balances[t.id]+=c.amount;}}
 for(const t of eligible){const c=f.rewardCards[f.choices[t.id]];if(c.kind==='steal'){const target=f.rewardDecisions[t.id]?.targetId;need(target&&target!==t.id&&Object.hasOwn(balances,target),'Robo pendiente.');const amount=Math.min(c.amount,Math.max(0,balances[target]));balances[target]-=amount;balances[t.id]+=amount;}}
 for(const t of e.teams)rows[t.id]=balances[t.id]-before[t.id];return rows;
 }
 for(const t of eligible){if(f.mode==='closeness'){need(f.target!==null&&Object.hasOwn(f.estimates,t.id),'Faltan cantidades.');values[t.id]=Math.abs(f.estimates[t.id]-f.target);}else if(f.mode==='hits'){const n=f.results[t.id]?.hits;need(Number.isInteger(n)&&n>=0,'Falta el turno.');if(n>0)values[t.id]=-n;}else if(f.results[t.id]?.completed)values[t.id]=f.results[t.id].ms;}
 for(const t of e.teams){const v=values[t.id],rank=v===undefined?null:1+Object.values(values).filter(x=>x<v).length;rows[t.id]=rank===null?0:(r.game.scoring.positions||[100,75,50,25])[rank-1];}return rows;
}
function applyCalculated(e,r){const points=calculateFull(e,r);for(const t of r.turns){t.timer.status='finished';t.timer.deadline=null;t.outcome={success:points[t.teamId]>0,participated:t.representativeId!==null,points:points[t.teamId],manual:true,reason:'Resultado calculado con las reglas definitivas'};}}
// El importe de la tarjeta es un máximo. Publica solo el movimiento previsto
// tras revelar, con el saldo previo y el orden de equipos del motor.
export function revealedRewards(r){
 const f=r.full;
 if(!f.revealed)return null;
 const cards=f.rewardCards.map((c,index)=>({index,kind:c.kind,amount:c.amount,teamId:Object.keys(f.choices).find(t=>f.choices[t]===index)||null,challenge:c.kind==='challenge'?f.challenges[challengeIndex(c)]:null}));
 if(f.rewardSchema===2){
  const result=settleRewards(f,r.turns.map(t=>t.teamId));
  for(const card of cards){
   if(card.kind==='gift')continue;
   const limit=card.kind==='steal'?card.amount:CHALLENGE_TRANSFERS[f.rewardCards[card.index].slot];
   const passed=card.kind==='challenge'?f.rewardDecisions[card.teamId]?.success??null:null;
   card.balance={limit,passed,sources:result?result.sources[card.teamId]||[]:null};
  }
 }else if(f.choiceOrder&&f.rewardPolicy){
  const available={...f.rewardSnapshot.balances};
  for(const {teamId} of r.turns){
   const card=cards[f.choices[teamId]];
   if(card?.kind!=='steal')continue;
   const from=f.rewardSnapshot.targets[teamId],amount=Math.min(card.amount,available[from]);
   available[from]-=amount;
   card.transfer={from,amount};
  }
 }
 return cards;
}
export function publicFull(r,phase=null){const f=r.full;if(!f)return null;const card=phase==='timer_active'&&f.clock.status==='running'&&teamCardAllowed(r.game)&&r.currentTeamId?f.cards[r.currentTeamId]:null;return {...(f.choiceOrder?{selection:{order:[...f.choiceOrder],activeTeamId:f.revealed?null:f.choiceOrder.find(tid=>!Object.hasOwn(f.choices,tid))||null,cards:Array.from({length:6},(_,index)=>({index,teamId:Object.keys(f.choices).find(tid=>f.choices[tid]===index)||null}))}}:{}),...(card?{publicCard:{teamId:r.currentTeamId,id:card.id,text:card.target||card.text,...(r.game.id==='palabras-prohibidas'?{forbidden:[...card.forbidden]}:{})}}:{}),simultaneous:f.simultaneous,unlimited:r.game.unlimited===true,progress:r.game.id==='manos-mantequilla'?[]:r.turns.map(t=>({teamId:t.teamId,hits:r.game.id==='rebote-imposible'?t.bounces||0:null,completed:f.results[t.teamId]?.completed===true})),rewards:revealedRewards(r)};}
export function validateFull(e,r){
 const f=r.full;need(isFull(r.game)&&f?.version===1&&f.mode===r.game.scoring.mode&&typeof f.simultaneous==='boolean','Motor definitivo inválido.');
 if(f.manualRevision!==undefined)need(f.manualRevision===1&&r.game.manualRevision===1&&f.simultaneous===(r.game.executionMode==='simultaneous'),'Modalidad de ejecución alterada.');
 const tids=e.teams.map(t=>t.id),cardIds=new Set((r.game.cards||[]).map(c=>c.id));need(Array.isArray(f.deck)&&Array.isArray(f.usedCards)&&new Set(f.usedCards).size===f.usedCards.length&&f.usedCards.every(x=>x.startsWith(r.game.id+':')&&cardIds.has(x.slice(r.game.id.length+1))),'Registro de tarjetas inválido.');
 need(new Set(f.deck.map(c=>c.id)).size===f.deck.length&&f.deck.every(c=>cardIds.has(c.id)&&!f.usedCards.includes(`${r.game.id}:${c.id}`)&&JSON.stringify(c)===JSON.stringify(r.game.cards.find(x=>x.id===c.id))),'Banco adulterado.');
 for(const [tid,c] of Object.entries(f.cards))need(tids.includes(tid)&&(!c||cardIds.has(c.id)&&f.usedCards.includes(`${r.game.id}:${c.id}`)&&JSON.stringify(c)===JSON.stringify(r.game.cards.find(x=>x.id===c.id))),'Tarjeta activa inválida.');
 const clock=f.clock;need(clock&&clock.durationMs===(r.game.seconds??3600)*1000&&Number.isFinite(clock.remainingMs)&&clock.remainingMs>=0&&clock.remainingMs<=clock.durationMs&&['idle','running','paused','finished'].includes(clock.status)&&Number.isFinite(f.elapsedMs)&&f.elapsedMs>=0,'Reloj definitivo inválido.');need(clock.status==='running'?Number.isFinite(clock.deadline)&&Number.isFinite(f.startedAt):clock.deadline===null,'Plazo definitivo inválido.');
 need(Array.isArray(f.logs)&&new Set(f.logs.map(x=>x.id)).size===f.logs.length&&f.logs.every(x=>tids.includes(x.teamId)&&cardIds.has(x.cardId)&&['correct','pass','infraction'].includes(x.action)),'Aciertos inválidos.');need(new Set(f.logs.map(x=>x.cardId)).size===f.logs.length,'Tarjeta resuelta dos veces.');
 for(const [tid,v] of Object.entries(f.results))need(tids.includes(tid)&&(!v.completed||f.mode!=='position'||Number.isInteger(v.ms)&&v.ms>=0&&(r.game.unlimited||v.ms<=clock.durationMs))&&typeof v.completed==='boolean'&&(v.ms===null||Number.isInteger(v.ms)&&v.ms>=0)&&Number.isInteger(v.hits)&&v.hits>=0,'Resultado definitivo inválido.');
 need(typeof f.revealed==='boolean'&&Array.isArray(f.challenges)&&f.challenges.length===2&&f.challenges.every(x=>typeof x==='string'&&x.trim()&&x.length<=1000),'Retos inválidos.');
 need(f.target===null||Number.isInteger(f.target)&&f.target>=0,'Objetivo inválido.');for(const [tid,v] of Object.entries(f.estimates))need(tids.includes(tid)&&Number.isInteger(v)&&v>=0,'Estimación inválida.');
 need((r.game.rewardBalance===2)===(f.rewardSchema===2),'Versión de premios inconsistente.');
 if(f.rewardSchema===2){
  need(r.game.id==='roba-y-gana'&&f.manualRevision===1&&(!f.revealed||f.choiceOrder&&f.rewardPolicy==='comeback-v2'),'Falta la clasificación del reparto.');
  for(const [tid,d] of Object.entries(f.rewardDecisions))need(f.revealed&&f.rewardCards[f.choices[tid]]?.kind==='challenge'&&typeof d.success==='boolean','Validación de reto inválida.');
 }
 if(f.rewardSchema!==undefined)validateRewardDeck(f,r.game);else need(Array.isArray(f.rewardCards)&&f.rewardCards.length===6&&new Set(f.rewardCards.map(c=>c.kind+':'+c.amount)).size===6&&f.rewardCards.every(c=>({gift:[100,75],steal:[50,25],challenge:[100,50]})[c.kind]?.includes(c.amount)),'Baraja de premios inválida.');
 if(f.choiceOrder){need(f.manualRevision===1&&f.mode==='special'&&f.choiceOrder.length===tids.filter(t=>r.representatives[t]!==null).length&&new Set(f.choiceOrder).size===f.choiceOrder.length&&f.choiceOrder.every(t=>tids.includes(t)&&r.representatives[t]!==null),'Orden de elección inválido.');const chosen=Object.keys(f.choices);need(f.choiceOrder.slice(0,chosen.length).every(t=>chosen.includes(t)),'Elección fuera de turno.');}
 need(new Set(Object.values(f.choices)).size===Object.keys(f.choices).length&&Object.entries(f.choices).every(([tid,n])=>tids.includes(tid)&&Number.isInteger(n)&&n>=0&&n<6),'Elecciones duplicadas.');if(f.revealed)need(e.teams.every(t=>r.representatives[t.id]===null||Object.hasOwn(f.choices,t.id)),'Revelación anticipada.');
 if(r.game.requiredRepresentatives===2&&r.representativesConfirmed&&Object.keys(f.pairs).length)for(const t of e.teams)if(r.representatives[t.id]!==null)need(f.pairs[t.id]?.length===2&&new Set(f.pairs[t.id]).size===2&&f.pairs[t.id].every(p=>t.members.includes(p))&&f.pairs[t.id][0]===r.representatives[t.id],'Pareja inválida.');
 if(['timer_active','timer_paused'].includes(e.phase)&&e.activeRoundId===r.id)need(clock.status===(e.phase==='timer_active'?'running':'paused'),'Fase y reloj diferentes.');
 if(r.status==='completed'){const points=calculateFull(e,r),a=r.attempts.find(x=>x.status==='active');need(a&&tids.every(t=>a.outcomes[t]?.points===points[t]),'Asignación distinta al cálculo definitivo.');}
 if(f.scoreOverride)need(typeof f.scoreOverride.reason==='string'&&f.scoreOverride.reason.trim()&&tids.every(t=>Number.isInteger(f.scoreOverride.points[t])&&f.scoreOverride.points[t]>=r.game.scoring.min&&f.scoreOverride.points[t]<=r.game.scoring.max),'Corrección de puntos inválida.');
 if(r.draft&&!r.draft.manualOverride){const points=calculateFull(e,r);need(tids.every(t=>r.draft.outcomes[t]?.points===points[t]),'La revisión no coincide con los resultados calculados.');}
 if(f.rewardPolicy){const snap=f.rewardSnapshot;need(Array.isArray(snap?.basis)&&new Set(snap.basis.map(m=>m.id)).size===snap.basis.length&&snap.basis.every(m=>e.ledger.some(old=>old.id===m.id&&old.teamId===m.teamId&&old.amount===m.amount&&old.roundId!==r.id)),'Base de clasificación previa inválida.');need(tids.every(t=>snap.balances[t]===snap.basis.filter(m=>m.teamId===t).reduce((a,m)=>a+m.amount,0)),'Saldo previo alterado.');const ordered=[...tids].sort((a,b)=>snap.balances[b]-snap.balances[a]||tids.indexOf(a)-tids.indexOf(b));need(tids.every(t=>snap.targets[t]===ordered.find(x=>x!==t)),'Víctima ajena a la clasificación anterior.');need(f.rewardPolicy===(f.rewardSchema===2?'comeback-v2':'pre-reveal-ranking-v1')&&f.rewardSnapshot?.version===1&&tids.every(t=>Number.isInteger(f.rewardSnapshot.balances[t])&&f.rewardSnapshot.balances[t]>=0&&tids.includes(f.rewardSnapshot.targets[t])&&f.rewardSnapshot.targets[t]!==t),'Clasificación previa inválida.');}
 return true;
}
