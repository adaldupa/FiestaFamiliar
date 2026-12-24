const {test,before,after}=require('node:test');const assert=require('node:assert/strict');const {chromium}=require('playwright');const {spawn}=require('node:child_process');const fs=require('node:fs');
let browser,server,url,fixtures,C;const KEY='retos.equipos.v2';const evidence='evidencia/ajustes-manuales';
before(async()=>{fixtures=await import('./full-fixtures.js');C=await import('../src/contest-core.js');fs.mkdirSync(evidence,{recursive:true});server=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1']);url=await new Promise((resolve,reject)=>{let text='';server.stdout.on('data',c=>{text+=c;const m=text.match(/port (\d+)/);if(m)resolve('http://127.0.0.1:'+m[1]);});server.on('error',reject);});browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});});
after(async()=>{await browser?.close();server?.kill();});
async function setup(game,viewport={width:1440,height:900}){const context=await browser.newContext({viewport}),page=await context.newPage(),s=fixtures.fresh();fixtures.open(s,game);await page.goto(url+'/index.html');await page.waitForSelector('.section-nav');await page.evaluate(({k,s})=>localStorage.setItem(k,JSON.stringify(s)),{k:KEY,s});await page.reload();await page.locator('.section-nav [data-section="concurso"]').click();await page.locator('[data-full="start"]').click();const tv=await context.newPage();await tv.goto(url+'/publico.html');await tv.locator('[data-public-screen="execution"]').waitFor();return {context,page,tv};}
const state=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
for(const game of ['palabras-prohibidas','hazme-sonido'])test('TV y cambios reales de tarjeta: '+game,async()=>{const {context,page,tv}=await setup(game);const card=C.activeRound(C.activeEvent(await state(page))).full.cards.t1;await tv.locator(`[data-card-id="${card.id}"]`).waitFor();const text=await tv.locator('.tv-team-card').innerText();assert.ok(text.includes(card.target||card.text));if(card.forbidden)for(const word of card.forbidden)assert.ok(text.includes(word));await page.locator('[data-full="correct"]').click();await tv.locator(`[data-card-id="${card.id}"]`).waitFor({state:'detached'});await page.locator('[data-full="pause"]').click();await tv.locator('.tv-team-card').waitFor({state:'detached'});await tv.screenshot({path:`${evidence}/${game}-pausa.png`});await context.close();});
for(const viewport of [{width:1440,height:900},{width:420,height:900}])test(`Actor: cuatro botones y reloj dentro de la vista ${viewport.width}`,async()=>{const {context,page,tv}=await setup('actor',viewport);await page.locator('.host-live-toolbar').scrollIntoViewIfNeeded();const boxes=await page.locator('[data-full="complete"]').evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return {top:b.top,bottom:b.bottom,left:b.left,right:b.right};}));assert.equal(boxes.length,4);for(const b of boxes){assert.ok(b.top>=0&&b.bottom<=viewport.height,JSON.stringify(b));assert.ok(b.left>=0&&b.right<=viewport.width);}const clock=await page.locator('#full-clock').boundingBox();assert.ok(clock.y>=0&&clock.y+clock.height<=viewport.height);assert.equal(await tv.locator('.tv-team-card').count(),0);await page.screenshot({path:`${evidence}/actor-${viewport.width}.png`,fullPage:false});await context.close();});
test('ruleta amplia, marcador compacto y selección sin lista residual',async()=>{const context=await browser.newContext({viewport:{width:1920,height:1080}}),page=await context.newPage(),s=fixtures.fresh();await page.goto(url+'/index.html');await page.waitForSelector('.section-nav');await page.evaluate(({k,s})=>localStorage.setItem(k,JSON.stringify(s)),{k:KEY,s});await page.reload();await page.locator('.section-nav [data-section="concurso"]').click();await page.locator('#contest-draw button').click();const tv=await context.newPage();await tv.goto(url+'/publico.html');await tv.locator('.screen-wheel .wheel-assembly').waitFor();const wheel=await tv.locator('.screen-wheel .wheel-assembly').boundingBox();assert.ok(wheel.width>=500);await tv.waitForTimeout(2800);assert.equal(await tv.locator('.wheel-eligible').count(),0);await tv.screenshot({path:`${evidence}/ruleta-tv.png`});await context.close();});

test('ruleta: el eje permanece centrado y el puntero alineado en celular y TV',async()=>{
 const context=await browser.newContext();
 try{
  for(const [file,width,height] of [['index.html',390,844],['publico.html',1280,720],['publico.html',1920,1080]]){
   const page=await context.newPage();
   await page.setViewportSize({width,height});
   await page.goto(url+'/'+file);
   const errors=await page.evaluate(async()=>{
    const {renderWheel}=await import('/src/wheel.js');
    const root=document.createElement('div');
    root.className='screen-wheel';
    if(document.body.classList.contains('tv-body'))root.style.containerType='size';
    else root.className='contest-host';
    root.style.cssText+=';position:fixed;inset:0';
    document.body.appendChild(root);
    const candidates=Array.from({length:12},(_,i)=>({title:'Reto '+i}));
    const center=node=>{
     const b=node.getBoundingClientRect();
     return [b.x+b.width/2,b.y+b.height/2];
    };
    return [0,200,750,1800,2400].map(t=>{
     root.innerHTML=renderWheel({candidates,startedAt:0,duration:2400,rotation:2325},t);
     const wheel=root.querySelector('.labelled-wheel'),pin=root.querySelector('.wheel-pin');
     const [x,y]=center(wheel),[px,py]=center(pin);
     return Math.max(Math.abs(px-x),Math.abs(py-y),Math.abs(center(root.querySelector('.wheel-pointer'))[0]-x));
    });
   });
   assert.ok(errors.every(n=>n<0.5),file+' '+width+' '+errors);
   await page.close();
  }
 }finally{await context.close();}
});
