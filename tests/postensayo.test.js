import {test} from 'node:test';import assert from 'node:assert/strict';
import * as C from '../src/contest-core.js';import * as T from '../src/teams-core.js';import * as X from '../src/closure-core.js';import * as F from '../src/full-engines.js';
import {installApproved} from '../src/approved-catalog.js';import {manualCatalog} from '../src/manual-rules.js';import {renderFullHost} from '../src/full-host.js';import {renderContest} from '../src/contest-host.js';import {sanitizeContest,renderContestStage} from '../src/contest-show.js';
import {fresh,open,catalog} from './full-fixtures.js';import {revised,corrected,openRevised,playRevised} from './postensayo-fixtures.js';
const reload=s=>T.validateState(T.clone(s));
for(const id of ['actor','tararea'])test(`${id}: cuatro turnos, tiempos independientes, pausa, privacidad, empate y no completar`,()=>{
 const s=revised(),r=openRevised(s,id),f=r.full,e=C.activeEvent(s);assert.equal(f.simultaneous,false);assert.equal(r.currentTeamId,'t1');assert.equal(Object.keys(f.cards).length,1);
 if(id==='tararea'){const old=f.cards.t1.id;F.fullAction(s,'change-song',{teamId:'t1'});assert.notEqual(f.cards.t1.id,old);assert.throws(()=>F.fullAction(s,'change-song',{teamId:'t2'}));}
 C.startTimer(s,10000);assert.throws(()=>F.fullAction(s,'complete',{teamId:'t2'},11000));C.pauseTimer(s,11000);reload(s);C.startTimer(s,20000);F.fullAction(s,'complete',{teamId:'t1'},22000);assert.equal(f.results.t1.ms,3000);assert.equal(r.currentTeamId,'t2');assert.equal(f.clock.remainingMs,r.game.seconds*1000);assert.equal(f.clock.status,'idle');
 C.startTimer(s,100000);F.fullAction(s,'complete',{teamId:'t2'},103000);C.startTimer(s,200000);assert.equal(C.recoverTimer(s,200001+r.game.seconds*1000),true);assert.equal(f.results.t3.completed,false);C.startTimer(s,400000);F.fullAction(s,'complete',{teamId:'t4'},404000);
 assert.deepEqual(F.calculateFull(e,r),{t1:100,t2:100,t3:0,t4:50});reload(s);const dto=T.publicSnapshot(s).contest;assert.equal(dto.execution.publicCard,undefined);assert.ok(!JSON.stringify(dto).includes(f.cards.t1.text));
 C.reviewScores(s);C.confirmScores(s,r.draft.id);C.undoScores(s,'Corregir tiempo');F.fullAction(s,'correct-result',{teamId:'t4',ms:2000,reason:'Tiempo validado'});C.reviewScores(s);C.confirmScores(s,r.draft.id);assert.deepEqual(C.scores(e),{t1:75,t2:75,t3:0,t4:100});reload(s);
});
for(const id of ['palabras-prohibidas','hazme-sonido'])test(`${id}: TV pública y avance de tarjeta sin repetir tras recarga`,()=>{const s=revised(),r=openRevised(s,id);C.startTimer(s,10000);const ids=[];for(const action of ['correct','pass',...(id==='palabras-prohibidas'?['infraction']:[])]){const dto=sanitizeContest(T.publicSnapshot(s).contest),card=dto.execution.publicCard;assert.ok(card);assert.equal(card.teamId,r.currentTeamId);if(id==='palabras-prohibidas')assert.equal(card.forbidden.length,3);ids.push(card.id);F.fullAction(s,action,{teamId:r.currentTeamId,cardId:card.id,confirmed:true},11000);reload(s);}assert.equal(new Set(ids).size,ids.length);C.finishTimer(s,12000);assert.equal(r.full.results.t1.hits,1);assert.ok(!ids.includes(r.full.cards.t2.id));assert.equal(T.publicSnapshot(s).contest.execution.publicCard,undefined);});
test('Roba: seis ocultas, orden por clasificación, dueños públicos, retos explícitos y robos automáticos',()=>{const s=revised();playRevised(s,'galleta-viajera');const r=openRevised(s,'roba-y-gana'),f=r.full,e=C.activeEvent(s);C.startTimer(s,10000);assert.deepEqual(f.choiceOrder,['t1','t2','t3','t4']);assert.throws(()=>F.fullAction(s,'choose',{teamId:'t2',index:0},11000));
 const slots=['stealA','giftA','challengeA','challengeB'];for(let i=0;i<4;i++){const tid=f.choiceOrder[i];F.fullAction(s,'choose',{teamId:tid,index:f.rewardCards.findIndex(c=>c.slot===slots[i])},11000);const dto=sanitizeContest(T.publicSnapshot(s).contest);assert.equal(dto.execution.selection.cards.filter(c=>c.teamId).length,i+1);assert.equal(dto.execution.rewards,null);assert.ok(!JSON.stringify(dto).includes('rewardCards'));reload(s);}
 F.fullAction(s,'reveal',{},12000);assert.equal(f.rewardDecisions.t1,undefined);assert.throws(()=>F.fullAction(s,'reward',{teamId:'t1',targetId:'t2'},12001));assert.equal(T.publicSnapshot(s).contest.execution.rewards.length,6);assert.throws(()=>C.finishTimer(s,12500));F.fullAction(s,'reward',{teamId:'t3',success:true},13000);F.fullAction(s,'reward',{teamId:'t4',success:false},13000);C.finishTimer(s,14000);assert.deepEqual(F.calculateFull(e,r),{t1:-25,t2:25,t3:75,t4:0});C.reviewScores(s);C.confirmScores(s,r.draft.id);assert.throws(()=>C.confirmScores(s,r.draft?.id));reload(s);});
test('Roba: renderiza seis grandes con dueños, resultados agrupados y no elegidas',()=>{const s=revised(),r=openRevised(s,'roba-y-gana');C.startTimer(s,10000);let dto=sanitizeContest(T.publicSnapshot(s).contest),tv=renderContestStage(dto),host=renderFullHost(s,10000);assert.equal((tv.match(/facedown/g)||[]).length,6);assert.ok(host.includes('Elige'));for(const [i,tid] of r.full.choiceOrder.entries())F.fullAction(s,'choose',{teamId:tid,index:i},11000);F.fullAction(s,'reveal',{},12000);tv=renderContestStage(sanitizeContest(T.publicSnapshot(s).contest));host=renderFullHost(s,12000);assert.equal((tv.match(/reward-tile revealed/g)||[]).length,6);assert.ok(tv.includes('Tarjetas que nadie eligió'));assert.ok(host.includes('Resultados por equipo'));});
test('revisiones nuevas no reescriben eventos ni biblioteca histórica; instalación idempotente',()=>{const s=fresh(),r=open(s,'actor'),events=JSON.stringify(s.contest.events),versions=T.clone(s.contest.library.versions);installApproved(s,corrected);assert.equal(JSON.stringify(s.contest.events),events);assert.deepEqual(s.contest.library.versions.slice(0,versions.length),versions);assert.equal(r.full.simultaneous,true);const n=s.contest.library.versions.length;installApproved(s,manualCatalog(catalog));assert.equal(s.contest.library.versions.length,n);reload(s);});
for(const k of [2,3,4])test(`concurso corregido ${k} equipos: 14 rondas, doce juegos, repetición autorizada y premiación`,()=>{let s=revised(k);for(const g of [...catalog.games].sort((a,b)=>Number(a.id==='roba-y-gana')-Number(b.id==='roba-y-gana'))){playRevised(s,g.id,()=>reload(s));s=reload(s);}C.nextRound(s);assert.equal(C.ordinaryGamesExhausted(s),true);assert.ok(renderContest(s).includes('Finalizar concurso'));const before=JSON.stringify(s);assert.throws(()=>C.drawGame(s,'extra',1000));assert.equal(JSON.stringify(s),before);for(let i=0;i<2;i++){playRevised(s,'roba-y-gana',()=>reload(s));if(i===0)C.nextRound(s);}const e=C.activeEvent(s);assert.equal(e.rounds.length,14);assert.ok(e.rounds.slice(-2).every(r=>e.audit.some(a=>a.type==='game_drawn'&&a.roundId===r.id&&a.detail.extraRewardAuthorized)));X.beginAwards(s,'Ensayo automatizado');const a=e.awards;while(a.index<a.places.length-1)X.awardsAction(s,'next',{ceremonyId:a.id,index:a.index});X.awardsAction(s,'finish',{ceremonyId:a.id,reason:'Cierre'});reload(s);assert.equal(e.status,'finished');assert.ok(Object.values(C.scores(e)).every(n=>n>=0));});

test('Torre: codos en conductor y TV, misma ronda simultánea y puntuación',()=>{
 const s=fresh(),e=C.activeEvent(s),old=T.clone(e.selectedGames);
 const r=open(s,'torre-traicionera');
 assert.deepEqual(e.selectedGames,old);
 assert.equal(r.full.simultaneous,true);
 assert.equal(r.full.clock.durationMs,90000);
 const dto=sanitizeContest(T.publicSnapshot(s).contest);
 assert.deepEqual(dto.game.steps,corrected.games.find(g=>g.id===r.game.id).steps);
 for(const html of [renderFullHost(s,10000),renderContestStage(dto)]){
  assert.match(html,/solo los codos/);
  assert.match(html,/seis vasos \(3, 2 y 1\)/);
  assert.match(html,/No uses manos ni dedos para sujetar, empujar o acomodar/);
 }
 C.startTimer(s,10000);
 for(const [teamId,time] of [['t1',20000],['t2',20000],['t3',99999]])F.fullAction(s,'complete',{teamId},time);
 assert.throws(()=>F.fullAction(s,'complete',{teamId:'t4'},100001));
 assert.equal(C.recoverTimer(s,100001),true);
 assert.deepEqual(r.turns.map(t=>t.outcome.points),[100,100,50,0]);
 reload(s);
});

test('Roba: la TV oculta movimientos hasta revelar y muestra el saldo transferible entre dos robos',()=>{
 const s=revised(),e=C.activeEvent(s);
 playRevised(s,'galleta-viajera');
 X.configureRewardAmounts(s,{giftA:100,giftB:75,stealA:80,stealB:60,challengeA:100,challengeB:50});
 const r=openRevised(s,'roba-y-gana'),f=r.full;
 C.startTimer(s,10000);
 for(const [i,slot] of ['giftA','stealA','stealB','giftB'].entries()){
  F.fullAction(s,'choose',{teamId:f.choiceOrder[i],index:f.rewardCards.findIndex(c=>c.slot===slot)},11000);
 }
 assert.equal(T.publicSnapshot(s).contest.execution.rewards,null);
 F.fullAction(s,'reveal',{},12000);
 const dto=sanitizeContest(T.publicSnapshot(s).contest),tv=renderContestStage(dto);
 assert.ok(!JSON.stringify(dto).includes('rewardSnapshot'));
 assert.ok(tv.includes('Robo de hasta 60 puntos'));
 for(const [tid,amount] of [['t2',12],['t3',25]]){
  assert.deepEqual(dto.execution.rewards.find(c=>c.teamId===tid).balance.sources,[{from:'t1',amount}]);
  assert.ok(tv.includes(`Gana +${amount} puntos · ${e.teams[0].name} pierde ${amount}`));
 }
 assert.equal(dto.execution.rewards.filter(c=>c.balance?.sources.length).length,2);
 assert.deepEqual(F.calculateFull(e,r),{t1:63,t2:12,t3:25,t4:75});
 assert.deepEqual(C.scores(e),{t1:100,t2:75,t3:50,t4:25});
 reload(s);
});

import {settleRewards,rewardCards,DEFAULT_REWARDS} from '../src/reward-config.js';
function project(scores,slots,success=true){
 const ids=scores.map((_,i)=>'t'+(i+1)),cards=rewardCards(DEFAULT_REWARDS);
 const byTeam=fn=>Object.fromEntries(ids.map((id,i)=>[id,fn(i)]));
 const f={rewardSnapshot:{balances:byTeam(i=>scores[i])},rewardCards:cards,
  choices:byTeam(i=>cards.findIndex(c=>c.slot===slots[i])),rewardDecisions:byTeam(()=>({success}))};
 const {points,sources}=settleRewards(f,ids);
 return {final:ids.map((id,i)=>scores[i]+points[id]),sources};
}
test('Remontada: seis importes y tres marcadores aprobados',()=>{
 assert.deepEqual(DEFAULT_REWARDS,{giftA:25,giftB:25,stealA:100,stealB:75,challengeA:50,challengeB:50});
 assert.deepEqual(project([500,250],['giftA','stealA']).final,[425,350]);
 assert.deepEqual(project([600,425,300],['stealA','giftB','challengeA']).final,[525,450,425]);
 assert.deepEqual(project([700,500,425,350],['giftB','giftA','challengeB','stealA']).final,[575,525,525,450]);
});
test('Remontada: prorrateo, colíderes, empates y saldo insuficiente',()=>{
 assert.deepEqual(project([600,200,100,0],['giftA','challengeB','stealB','stealA']).final,[475,283,150,67]);
 assert.deepEqual(project([301,301,100,1],['stealA','giftA','stealB','challengeA'],false).final,[263,289,175,1]);
 assert.deepEqual(project([10,10,10],['stealA','challengeA','stealB']).final,[10,60,10]);
 assert.deepEqual(project([10,0,0,0],['stealB','challengeA','challengeB','stealA']).final,[0,54,53,3]);
 assert.deepEqual(project([41,0],['stealA','stealB']).final,[21,20]);
});
test('Remontada: validación, recarga, corrección y un solo asiento por equipo',()=>{
 const s=revised(),e=C.activeEvent(s);
 playRevised(s,'galleta-viajera');
 const r=openRevised(s,'roba-y-gana'),f=r.full;
 C.startTimer(s,10000);
 for(const [i,slot] of ['challengeA','challengeB','stealB','stealA'].entries())
  F.fullAction(s,'choose',{teamId:f.choiceOrder[i],index:f.rewardCards.findIndex(c=>c.slot===slot)},11000);
 F.fullAction(s,'reveal',{},12000);
 const tv=()=>renderContestStage(sanitizeContest(T.publicSnapshot(s).contest));
 assert.match(tv(),/Pendiente de validación/);
 assert.match(renderFullHost(s,12000),/robo de hasta 75/);
 F.fullAction(s,'reward',{teamId:'t1',success:true},12500);
 assert.throws(()=>C.finishTimer(s,12600));
 assert.doesNotMatch(tv(),/pierde/);
 F.fullAction(s,'reward',{teamId:'t2',success:false},13000);
 assert.match(tv(),/Reto fallado/);
 assert.match(tv(),/pierde 37/);
 reload(s);
 C.finishTimer(s,14000);
 assert.deepEqual(F.calculateFull(e,r),{t1:-12,t2:0,t3:25,t4:37});
 F.fullAction(s,'correct-reward',{teamId:'t2',success:true,reason:'Validado'},15000);
 assert.deepEqual(F.calculateFull(e,r),{t1:-24,t2:62,t3:25,t4:37});
 C.reviewScores(s);
 const id=r.draft.id;
 C.confirmScores(s,id);
 assert.throws(()=>C.confirmScores(s,id));
 assert.deepEqual(C.scores(e),{t1:76,t2:137,t3:75,t4:62});
 reload(s);
});

test('Remontada: respeta el historial y solo admite nuevos importes dentro de los topes',()=>{
 const s=revised(),e=C.activeEvent(s);
 const old={giftA:100,giftB:75,stealA:125,stealB:25,challengeA:100,challengeB:50};
 e.settings.rewardAmounts={...old};
 reload(s);
 const r=playRevised(s,'roba-y-gana');
 assert.deepEqual(r.full.rewardAmounts,DEFAULT_REWARDS);
 assert.deepEqual(e.settings.rewardAmounts,old);
 const history=T.clone(r);
 for(const values of [{stealA:101},{challengeA:926},{challengeB:951}])
  assert.throws(()=>X.configureRewardAmounts(s,{...DEFAULT_REWARDS,...values}));
 X.configureRewardAmounts(s,{...DEFAULT_REWARDS,giftA:30});
 const next=playRevised(s,'roba-y-gana');
 assert.equal(next.full.rewardAmounts.giftA,30);
 assert.deepEqual(r,history);
 reload(s);
});

test('Ruleta de remontada: tres retos puntuados antes de Roba, incluso con ventaja automática',()=>{
 const s=revised(),e=C.activeEvent(s);
 X.configureClosure(s,{enabled:true,lead:25,cooldown:1});
 const eligible=()=>C.eligibleGames(s).map(g=>g.id);
 assert.equal(eligible().length,11);
 assert.match(renderContest(s),/tras completar tres retos/);
 for(const id of ['galleta-viajera','picasso-oscuras','torre-traicionera']){
  assert.ok(!eligible().includes('roba-y-gana'));
  const r=playRevised(s,id);
  assert.ok(!r.draw.ids.includes('roba-y-gana'));
  assert.equal(r.draw.duration,5000);
  C.nextRound(s);
  reload(s);
 }
 assert.deepEqual(eligible(),['roba-y-gana']);
 X.configureClosure(s,{enabled:false});
 assert.ok(eligible().includes('roba-y-gana'));
 assert.ok(eligible().length>1);
 assert.equal(T.publicSnapshot(s).contest.availableCount,eligible().length);
});

test('Ruleta: omitir no adelanta Roba, sin movimiento se respeta y los giros guardados no se recalculan',()=>{
 const s=revised(),e=C.activeEvent(s);
 const r=C.drawGame(s,'giro',1000);
 assert.equal(r.draw.duration,5000);
 assert.ok(!r.draw.ids.includes('roba-y-gana'));
 assert.throws(()=>C.finishDraw(s,5999),/Espera/);
 assert.deepEqual(C.activeRound(C.activeEvent(reload(s))).draw,r.draw);
 r.draw.duration=2400;
 assert.deepEqual(C.activeRound(C.activeEvent(reload(s))).draw,r.draw);
 C.skipGame(s,'Falta material');
 for(const id of ['galleta-viajera','picasso-oscuras','torre-traicionera'].filter(id=>id!==r.game.id).slice(0,2)){
  playRevised(s,id);C.nextRound(s);
 }
 assert.ok(!C.eligibleGames(s).some(g=>g.id==='roba-y-gana'));
 s.presentation.reducedMotion=true;
 const quiet=C.drawGame(s,'quiet',9000);
 assert.equal(quiet.draw.duration,0);
 C.finishDraw(s,9000);
 assert.equal(e.phase,C.PHASE.SELECTED);
});

test('Una lista corta permite Roba solo con autorización al agotar los demás juegos',()=>{
 const s=revised(2),e=C.activeEvent(s);
 C.configureEventGames(s,e.selectedGames.filter(g=>['galleta-viajera','roba-y-gana'].includes(g.id)));
 assert.deepEqual(C.eligibleGames(s).map(g=>g.id),['galleta-viajera']);
 playRevised(s,'galleta-viajera');
 C.nextRound(s);
 assert.throws(()=>C.drawGame(s,'extra',9000),/autoriza/);
 const extra=C.drawGame(s,'extra',9000,{extraReward:true});
 assert.deepEqual(extra.draw.ids,['roba-y-gana']);
 reload(s);
});
