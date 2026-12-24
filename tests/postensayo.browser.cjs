const {test,before,after}=require('node:test');const assert=require('node:assert/strict');const {chromium}=require('playwright');const {spawn}=require('node:child_process');const fs=require('node:fs');
let browser,server,url,fixtures,C;const KEY='retos.equipos.v2',evidence='evidencia/postensayo';
before(async()=>{fixtures=await import('./postensayo-fixtures.js');C=await import('../src/contest-core.js');fs.mkdirSync(evidence,{recursive:true});server=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1']);url=await new Promise((resolve,reject)=>{let text='';server.stdout.on('data',c=>{text+=c;const m=text.match(/port (\d+)/);if(m)resolve('http://127.0.0.1:'+m[1]);});server.on('error',reject);});browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});});
after(async()=>{await browser?.close();server?.kill();});
async function setup(game){const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage(),s=fixtures.revised();fixtures.openRevised(s,game);await page.goto(url+'/index.html');await page.waitForSelector('.section-nav');await page.evaluate(({k,s})=>localStorage.setItem(k,JSON.stringify(s)),{k:KEY,s});await page.reload();await page.locator('.section-nav [data-section="concurso"]').click();await page.locator('[data-full="start"]').click();const tv=await context.newPage();await tv.goto(url+'/publico.html');await tv.locator('[data-public-screen="execution"]').waitFor();return {context,page,tv};}
for(const game of ['actor','tararea'])test('turno independiente y privacidad en navegador: '+game,async()=>{const {context,page,tv}=await setup(game);assert.equal(await page.locator('[data-full="complete"]').count(),1);assert.equal(await page.locator('.turn-overview article').count(),4);const secrets=await page.locator('.secret-card strong').allTextContents();for(const text of secrets)assert.ok(!(await tv.locator('body').innerText()).includes(text));await page.locator('[data-full="complete"]').click();await page.locator('[data-full="start"]').waitFor();await page.locator('[data-full="start"]').click();await page.locator('.host-live-toolbar').scrollIntoViewIfNeeded();const clock=await page.locator('#full-clock').boundingBox();assert.ok(clock.y>=0&&clock.y+clock.height<=900);await page.screenshot({path:`${evidence}/${game}-conductor.png`});await tv.screenshot({path:`${evidence}/${game}-tv.png`});await context.close();});
for(const game of ['palabras-prohibidas','hazme-sonido'])test('tarjeta pública y cambio sincronizado: '+game,async()=>{const {context,page,tv}=await setup(game);await tv.locator('.tv-team-card').waitFor();const old=await tv.locator('.tv-team-card').getAttribute('data-card-id');if(game==='palabras-prohibidas')assert.equal(await tv.locator('.tv-team-card li').count(),3);await page.locator('[data-full="correct"]').click();await tv.locator(`[data-card-id="${old}"]`).waitFor({state:'detached'});await tv.screenshot({path:`${evidence}/${game}-tv.png`});await context.close();});
test('Roba seis tarjetas y resultados agrupados',async()=>{const {context,page,tv}=await setup('roba-y-gana');await tv.locator('.reward-tile.facedown').first().waitFor();assert.equal(await tv.locator('.reward-tile.facedown').count(),6);for(let i=0;i<4;i++)await page.locator(`[data-full="choose"][data-index="${i}"]`).click();await page.locator('[data-full="reveal"]').click();await page.locator('dialog[open] button').last().click();await tv.locator('.reward-tile.revealed').first().waitFor();assert.equal(await tv.locator('.reward-tile.revealed').count(),6);await page.screenshot({path:`${evidence}/roba-conductor.png`});await tv.screenshot({path:`${evidence}/roba-tv.png`});await context.close();});

test('Ensayo físico: reglas de codos y transferencia visible solo al revelar',async()=>{
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 try{
  const page=await context.newPage(),s=fixtures.revised();
  fixtures.playRevised(s,'torre-traicionera');
  const r=fixtures.openRevised(s,'roba-y-gana');
  await page.goto(url+'/index.html');
  await page.waitForSelector('.section-nav');
  await page.evaluate(({k,s})=>localStorage.setItem(k,JSON.stringify(s)),{k:KEY,s});
  await page.reload();
  await page.locator('.section-nav [data-section="concurso"]').click();
  await page.locator('[data-full="start"]').click();
  const tv=await context.newPage();
  await tv.goto(url+'/publico.html');
  await tv.locator('.reward-tile.facedown').first().waitFor();
  for(const slot of ['giftB','stealA','giftA','stealB']){
   const index=r.full.rewardCards.findIndex(c=>c.slot===slot);
   await page.locator(`[data-full="choose"][data-index="${index}"]`).click();
  }
  assert.ok(!(await tv.locator('body').innerText()).includes('pierde'));
  await page.locator('[data-full="reveal"]').click();
  await page.locator('#confirmation button[value="ok"]').click();
  const teams=C.activeEvent(s).teams;
  for(const [i,n] of [[1,12],[3,37]]){
   const tile=tv.locator('.reward-tile.revealed').filter({hasText:teams[i].name});
   await tile.getByText(`Gana +${n} puntos · ${teams[0].name} pierde ${n}`).waitFor();
  }
 }finally{await context.close();}
 const {context:ctx,page:host,tv}=await setup('torre-traicionera');
 try{
  assert.match(await host.locator('#concurso details').first().textContent(),/solo los codos/);
  assert.match(await tv.locator('.challenge-rule').innerText(),/No uses manos ni dedos/);
  assert.equal(await host.locator('[data-full="complete"]').count(),4);
 }finally{await ctx.close();}
});

test('Remontada en TV y conductor: reto pendiente, reparto y confirmación',async()=>{
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 try{
  const page=await context.newPage(),s=fixtures.revised();
  fixtures.playRevised(s,'galleta-viajera');
  const r=fixtures.openRevised(s,'roba-y-gana'),teams=C.activeEvent(s).teams;
  await page.goto(url+'/index.html');
  await page.waitForSelector('.section-nav');
  await page.evaluate(({k,s})=>localStorage.setItem(k,JSON.stringify(s)),{k:KEY,s});
  await page.reload();
  await page.locator('.section-nav [data-section="concurso"]').click();
  await page.locator('[data-full="start"]').click();
  const tv=await context.newPage();
  await tv.goto(url+'/publico.html');
  await tv.locator('.reward-tile.facedown').first().waitFor();
  for(const slot of ['stealA','giftA','challengeA','stealB']){
   const index=r.full.rewardCards.findIndex(c=>c.slot===slot);
   await page.locator(`[data-full="choose"][data-index="${index}"]`).click();
  }
  await page.locator('[data-full="reveal"]').click();
  await page.locator('#confirmation button[value="ok"]').click();
  await tv.getByText('Pendiente de validación').waitFor();
  assert.ok(!(await tv.locator('body').innerText()).includes('pierde'));
  const form=page.locator('[data-full-form="reward"]');
  await form.locator('select').selectOption('true');
  await form.locator('button').click();
  for(const view of [page,tv]){
   await view.getByText(`Reto superado +50 · Gana +25 puntos · ${teams[0].name} pierde 25`).waitFor();
   await view.getByText(`Gana +37 puntos · ${teams[0].name} pierde 37`).waitFor();
  }
  await page.locator('[data-full="finish"]').click();
  await page.locator('#confirmation button[value="ok"]').click();
  await page.locator('[data-contest="review"]').click();
  await page.locator('[data-contest="confirm"]').click();
  await page.locator('#confirmation button[value="ok"]').click();
  await tv.locator('[data-public-screen="results"]').waitFor();
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
  assert.deepEqual(C.scores(C.activeEvent(saved)),{t1:38,t2:100,t3:125,t4:62});
 }finally{await context.close();}
});
