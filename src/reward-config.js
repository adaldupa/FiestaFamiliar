// Parámetros de Roba y Gana: seis identidades fijas, importes congelados por aparición.
export const DEFAULT_REWARDS=Object.freeze({giftA:25,giftB:25,stealA:100,stealB:75,challengeA:50,challengeB:50});
export const LEGACY_REWARDS=Object.freeze({giftA:100,giftB:75,stealA:50,stealB:25,challengeA:100,challengeB:50});
export const REWARD_SLOTS=Object.freeze(['giftA','giftB','stealA','stealB','challengeA','challengeB']);
const need=(v,m)=>{if(!v)throw Error(m);};
export function rewardLimit(key,limits,balanced){
 if(!balanced)return limits.max;
 if(key.startsWith('steal'))return Math.min(100,limits.max);
 return limits.max-(CHALLENGE_TRANSFERS[key]||0);
}
export function validateRewardAmounts(a,limits={min:-1000,max:1000},balanced=false){
 need(a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length===6&&REWARD_SLOTS.every(k=>Object.hasOwn(a,k)&&Number.isInteger(a[k])&&a[k]>=1&&a[k]<=limits.max),'Los seis importes deben ser enteros positivos dentro del máximo aprobado de la ficha.');
 if(balanced)need(REWARD_SLOTS.every(k=>a[k]<=rewardLimit(k,limits,true)),'Cada robo admite hasta 100 puntos. Reserva también el margen del reto A (75) y B (50).');
 need(a.stealA+a.stealB<=-limits.min,'La suma de los dos robos supera el descuento máximo aprobado de la ficha.');return a;
}
export function rewardCards(a){return REWARD_SLOTS.map((slot,i)=>({slot,kind:i<2?'gift':i<4?'steal':'challenge',amount:a[slot],...(i>=4?{challengeIndex:i-4}:{})}));}
export function rewardSetup(e,g){const a={...futureRewards(e,g)};validateRewardAmounts(a,g.scoring,g.manualRevision===1);return {rewardSchema:g.manualRevision===1?2:1,rewardAmounts:a,rewardCards:rewardCards(a)};}
export function challengeIndex(c){return c.challengeIndex??(c.amount===100?0:1);}
export function validateRewardDeck(f,g){
 validateRewardAmounts(f.rewardAmounts,g.scoring,f.rewardSchema===2);need([1,2].includes(f.rewardSchema)&&Array.isArray(f.rewardCards)&&f.rewardCards.length===6&&new Set(f.rewardCards.map(c=>c.slot)).size===6,'Baraja configurable inválida.');const expected=rewardCards(f.rewardAmounts);
 for(const c of f.rewardCards){const match=expected.find(x=>x.slot===c.slot);need(match&&match.kind===c.kind&&match.amount===c.amount&&match.challengeIndex===c.challengeIndex,'La tarjeta no coincide con el importe congelado.');}
}

export const CHALLENGE_TRANSFERS=Object.freeze({challengeA:75,challengeB:50});
export function rewardDefaults(g){
 return g?.manualRevision===1?DEFAULT_REWARDS:LEGACY_REWARDS;
}
export function futureRewards(e,g){
 const saved=e.settings.rewardAmounts;
 return saved&&(g?.manualRevision!==1||e.settings.rewardAmountsVersion===2)?saved:rewardDefaults(g);
}

// Usa únicamente el marcador congelado antes de revelar. Los índices siguen
// el orden original de equipos para desempatar restos, nunca el de elección.
export function settleRewards(f,ids){
 const balances=f.rewardSnapshot.balances;
 const top=Math.max(...ids.map(id=>balances[id]));
 const leaders=ids.filter(id=>balances[id]===top);
 const points=Object.fromEntries(ids.map(id=>[id,0])),sources={},requests=[];
 for(const id of ids){
  const card=f.rewardCards[f.choices[id]];
  if(!card)continue;
  if(card.kind==='gift'){points[id]=card.amount;continue;}
  let limit=card.amount;
  if(card.kind==='challenge'){
   const passed=f.rewardDecisions[id]?.success;
   if(typeof passed!=='boolean')return null;
   if(!passed)continue;
   points[id]=card.amount;
   limit=CHALLENGE_TRANSFERS[card.slot];
  }
  const amount=Math.min(limit,Math.floor((top-balances[id])/2));
  if(amount>0)requests.push({id,amount});
 }
 const total=requests.reduce((n,x)=>n+x.amount,0);
 const pool=Math.min(total,150,top*leaders.length);
 if(total>pool){
  let extra=pool;
  for(const x of requests){
   x.remainder=x.amount*pool%total;
   x.amount=Math.floor(x.amount*pool/total);
   extra-=x.amount;
  }
  const byRemainder=[...requests].sort((a,b)=>b.remainder-a.remainder);
  for(const x of byRemainder.slice(0,extra))x.amount++;
 }
 // Hasta 150 unidades. Mantener el cursor entre tarjetas reparte también
 // los débitos impares entre colíderes sin cargar siempre al primero.
 let cursor=0;
 for(const {id,amount} of requests){
  const debits=new Map();
  for(let i=0;i<amount;i++){
   const from=leaders[cursor++%leaders.length];
   points[from]--;
   debits.set(from,(debits.get(from)||0)+1);
  }
  points[id]+=amount;
  sources[id]=Array.from(debits,([from,amount])=>({from,amount}));
 }
 return {points,sources};
}
