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
 F.fullAction(s,'reveal',{},12000);assert.equal(f.rewardDecisions.t1.targetId,'t2');assert.equal(T.publicSnapshot(s).contest.execution.rewards.length,6);assert.throws(()=>C.finishTimer(s,12500));F.fullAction(s,'reward',{teamId:'t3',success:true},13000);F.fullAction(s,'reward',{teamId:'t4',success:false},13000);C.finishTimer(s,14000);assert.deepEqual(F.calculateFull(e,r),{t1:50,t2:50,t3:100,t4:0});C.reviewScores(s);C.confirmScores(s,r.draft.id);assert.throws(()=>C.confirmScores(s,r.draft?.id));reload(s);});
test('Roba: renderiza seis grandes con dueños, resultados agrupados y no elegidas',()=>{const s=revised(),r=openRevised(s,'roba-y-gana');C.startTimer(s,10000);let dto=sanitizeContest(T.publicSnapshot(s).contest),tv=renderContestStage(dto),host=renderFullHost(s,10000);assert.equal((tv.match(/facedown/g)||[]).length,6);assert.ok(host.includes('Elige'));for(const [i,tid] of r.full.choiceOrder.entries())F.fullAction(s,'choose',{teamId:tid,index:i},11000);F.fullAction(s,'reveal',{},12000);tv=renderContestStage(sanitizeContest(T.publicSnapshot(s).contest));host=renderFullHost(s,12000);assert.equal((tv.match(/reward-tile revealed/g)||[]).length,6);assert.ok(tv.includes('Tarjetas que nadie eligió'));assert.ok(host.includes('Resultados por equipo'));});
test('revisiones nuevas no reescriben eventos ni biblioteca histórica; instalación idempotente',()=>{const s=fresh(),r=open(s,'actor'),events=JSON.stringify(s.contest.events),versions=T.clone(s.contest.library.versions);installApproved(s,corrected);assert.equal(JSON.stringify(s.contest.events),events);assert.deepEqual(s.contest.library.versions.slice(0,versions.length),versions);assert.equal(r.full.simultaneous,true);const n=s.contest.library.versions.length;installApproved(s,manualCatalog(catalog));assert.equal(s.contest.library.versions.length,n);reload(s);});
for(const k of [2,3,4])test(`concurso corregido ${k} equipos: 14 rondas, doce juegos, repetición autorizada y premiación`,()=>{let s=revised(k);for(const g of catalog.games){playRevised(s,g.id,()=>reload(s));s=reload(s);}C.nextRound(s);assert.equal(C.ordinaryGamesExhausted(s),true);assert.ok(renderContest(s).includes('Finalizar concurso'));const before=JSON.stringify(s);assert.throws(()=>C.drawGame(s,'extra',1000));assert.equal(JSON.stringify(s),before);for(let i=0;i<2;i++){playRevised(s,'roba-y-gana',()=>reload(s));if(i===0)C.nextRound(s);}const e=C.activeEvent(s);assert.equal(e.rounds.length,14);assert.ok(e.rounds.slice(-2).every(r=>e.audit.some(a=>a.type==='game_drawn'&&a.roundId===r.id&&a.detail.extraRewardAuthorized)));X.beginAwards(s,'Ensayo automatizado');const a=e.awards;while(a.index<a.places.length-1)X.awardsAction(s,'next',{ceremonyId:a.id,index:a.index});X.awardsAction(s,'finish',{ceremonyId:a.id,reason:'Cierre'});reload(s);assert.equal(e.status,'finished');assert.ok(Object.values(C.scores(e)).every(n=>n>=0));});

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
 for(const [tid,amount] of [['t2',80],['t3',20]]){
  assert.deepEqual(dto.execution.rewards.find(c=>c.teamId===tid).transfer,{from:'t1',amount});
  assert.ok(tv.includes(`Gana +${amount} puntos · ${e.teams[0].name} pierde ${amount}`));
 }
 assert.equal(dto.execution.rewards.filter(c=>c.transfer).length,2);
 assert.deepEqual(F.calculateFull(e,r),{t1:0,t2:80,t3:20,t4:75});
 assert.deepEqual(C.scores(e),{t1:100,t2:75,t3:50,t4:25});
 reload(s);
});
