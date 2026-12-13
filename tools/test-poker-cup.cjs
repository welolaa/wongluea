"use strict";
const {test}=require("node:test");
const {once}=require("node:events");
const assert=require("node:assert/strict");
const fs=require("node:fs"),crypto=require("node:crypto");
const {Cup,cast,draw,situation,mind,observe,distrust,decide}=require("../poker-cup.js");
const {pkPot}=require("../data.js");
function cup(t,size,watch,turbo=true){
  const g=new Cup({name:"guest",bots:draw(size,watch,5,"guest"),watch,turbo},()=>{});
  t.after(()=>g.stop());assert.ok(g.start());g.publish();return g;
}
function seeded(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
test("solo engine and browser cache references stay aligned",()=>{
  const read=name=>fs.readFileSync(require.resolve("../"+name),"utf8").replaceAll("\r\n","\n");
  for(const [source,file] of [["poker-cup.js","server/poker.js"],["poker-cup.js","net-phone.js"],["index.html","poker-cup.js"]]){
    const hash=crypto.createHash("sha256").update(read(file)).digest("hex").slice(0,12);
    assert.ok(read(source).includes(file.replace("server/","")+"?v="+hash),source+" / "+file);
  }
});
test("mixed fields have distinct names, styles, portraits and independent memories",()=>{
  for(const watch of [false,true])for(const n of [4,6,8]){
    const bots=draw(n,watch,cast[0].cat,cast[1].name,seeded(n));
    assert.equal(bots.length,n-(watch?0:1));
    for(const key of ["name","cat","style"])assert.equal(new Set(bots.map(b=>b[key])).size,bots.length);
    assert.ok(!bots.some(b=>b.name===cast[1].name||b.cat===cast[0].cat));
  }
  const detective=mind(cast[2]),quiet=mind(cast[1]);
  const a=distrust(detective,"hero"),b=distrust(quiet,"hero");
  observe(detective,"hero",.1);observe(quiet,"hero",.1);
  assert.ok(distrust(detective,"hero")-a>distrust(quiet,"hero")-b);
  assert.equal(distrust(detective,"other"),a);
  observe(detective,"hero",-.16);assert.ok(distrust(detective,"hero")<a);
  assert.equal(distrust(mind(cast[2]),"hero"),a);
});
test("bot decisions ignore all other private cards and change with distrust at the same price",t=>{
  const g=cup(t,4,true),p=g.p,id=p.toAct;
  const own=p.hands[id];
  p.hands=new Proxy(p.hands,{get(cards,key){assert.equal(key,id);return cards[key]}});
  const s=situation(p,id,null);
  assert.deepEqual(s.cards,own);assert.notEqual(s.cards,own);
  assert.ok(!("hands" in s));assert.ok(!("deck" in s));
  const spot={...s,cards:["As","Kd"],board:["2c","5d","7c","9s","Jh"],rivals:1,raiser:"hero",
    stack:300,call:80,price:80,pot:140,bb:10,reRaised:true,canRaise:false};
  const brain=mind(cast[2]);
  brain.reads.hero=.05;
  assert.equal(decide(brain,spot,seeded(72)).action,"fold");
  brain.reads.hero=.95;
  assert.equal(decide(brain,spot,seeded(72)).action,"call");
});
test("solo player can pause but cannot rebuy or force a deal. Tied busts share a rank",t=>{
  const g=cup(t,4,false);
  assert.deepEqual(Object.keys(g.snapshot().hands),["hero"]);
  g.pause(true);const rev=g.rev;g.tick();assert.equal(g.rev,rev);assert.equal(g.deadline,0);
  assert.equal(g.play("move",{action:"allin"}),false);
  g.pause(false);assert.equal(g.play("cancel"),false);assert.equal(g.play("deal"),false);
  const p=g.p;
  p.hands={hero:["2s","7d"],bot0:["As","Ah"],bot1:["Ks","Kh"],bot2:["Qs","Qh"]};
  g.board=["Ac","4h","6d","8s","9c"];
  for(let i=0;i<4;i++){
    const id=p.toAct;
    if(id==="hero")assert.ok(g.play("move",{action:"allin"}));
    else assert.ok(g.move(id,"call"));
  }
  // If hero acted last, finish calling the shove.
  while(p.toAct)assert.ok(g.move(p.toAct,"call"));
  for(let i=0;i<7&&!p.res;i++)g.tick();
  assert.equal(g.ranks.hero,2);assert.equal(g.champion,"bot0");
  assert.equal(g.deadline,0);assert.equal(g.play("next"),false);
  assert.equal(g.play("rebuy",{id:"hero"}),false);
});
test("eliminated player must opt into watching, then all the live seats are bots",t=>{
  const g=cup(t,4,false),p=g.p;
  p.hands={hero:["2s","7d"],bot0:["As","Ah"],bot1:["Ks","Kh"],bot2:["Qs","Qh"]};
  g.board=["Ac","4h","6d","8s","9c"];
  for(let i=0;i<8&&p.toAct;i++){
    const id=p.toAct;
    assert.ok(g.move(id,id==="hero"?"allin":id==="bot0"?"call":"fold"));
  }
  for(let i=0;i<7&&!p.res;i++)g.tick();
  assert.ok(g.waiting);assert.equal(g.ranks.hero,4);assert.equal(g.deadline,0);
  assert.equal(g.play("next"),false);assert.ok(g.play("watch"));
  assert.deepEqual(g.snapshot().hands,{});assert.ok(g.p.seat.every(id=>g.bots[id]));
  assert.ok(g.snapshot().cup.watch);
});
test("all-bot freezeout advances blinds, pays every chip and stops at the champion",{timeout:30000},t=>{
  const g=cup(t,6,true);
  assert.deepEqual(g.snapshot().hands,{});
  assert.equal(g.play("move",{action:"call"}),false);assert.ok(g.play("speed"));
  for(let i=0;i<2500&&!g.champion;i++){
    const p=g.p;
    assert.ok(g.deadline);
    assert.equal(p.clock.i,Math.min(13,Math.floor((p.h-1)/3)));
    assert.equal(Object.values(p.stacks).reduce((a,b)=>a+b,0)+(p.res?0:pkPot(p)),6000);
    if(!p.res)assert.ok(p.seat.every(id=>!g.ranks[id]));
    g.tick();
  }
  assert.ok(g.champion);assert.equal(g.p.stacks[g.champion],6000);
  assert.equal(g.deadline,0);assert.equal(g.ranks[g.champion],1);
  assert.equal(Object.keys(g.ranks).length,6);
  assert.equal(g.play("next"),false);
});

let chromium;
try{chromium=require("playwright").chromium}catch(e){if(e.code!=="MODULE_NOT_FOUND")throw e}

test("solo and spectator seats, clock pause, menus and switching back to online without a public room",{
  timeout:45000,skip:!chromium&&"requires Playwright Chromium"
},async t=>{
  const app=require("../server/server.js"),errors=[];
  const browser=await chromium.launch({args:["--mute-audio"]});
  t.after(async()=>{await browser.close();app.close()});
  app.listen(0,"127.0.0.1");await once(app,"listening");
  const root="http://127.0.0.1:"+app.address().port;
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
  p.setDefaultTimeout(6000);
  p.on("pageerror",e=>errors.push(e.message));
  await p.route("**/*",r=>new URL(r.request().url()).origin===root?r.continue():r.abort());
  await p.goto(root,{waitUntil:"domcontentloaded"});
  await p.fill("#entryName","มะนาว");await p.tap("#enterGame");
  await p.tap("#modeCup");await p.tap('[data-cup-size="8"]');
  assert.equal(await p.locator("#cupOpponents .catFace").count(),7);
  await p.tap('[data-cup-speed="5"]');await p.tap("#cupShuffle");
  await p.tap("#cupGo");await p.waitForSelector(".pkfelt.seats8");
  assert.equal(await p.locator(".pkspot .catFace").count(),8);
  assert.equal(await p.innerText(".pkspot.s0 b"),"คุณ");
  assert.equal(await p.locator(".pkhand .pcard.back").count(),2);
  await p.tap(".pkspot:not(.s0)");
  await p.waitForSelector(".cupRead.focus");assert.equal(await p.locator(".cupRead meter").count(),7);
  await p.tap("#pkDismiss");
  await p.tap("#mpLeave");await p.tap("#modeCup");await p.tap("#cupResume");
  await p.waitForSelector(".pkfelt.seats8");await p.tap("#mpLeave");
  await p.tap("#modeCup");await p.tap('[data-cup-watch="1"]');
  await p.tap('[data-cup-size="4"]');await p.tap("#cupGo");await p.waitForSelector(".pkfelt.seats4");
  assert.equal(await p.locator(".pkhand,.pkact,[data-pkplan]").count(),0);
  assert.equal(await p.innerText("#cupCount"),"ดูเกม 4/4");
  const chips=await p.innerText(".pkpot b");
  await p.tap("#cupCount");await p.waitForSelector(".cupRead");
  await p.waitForTimeout(2600);
  assert.equal(await p.innerText(".pkpot b"),chips);
  await p.tap("#pkDismiss");await p.tap('[data-table="speed"]');
  await p.waitForSelector(".pkspot.out,.pkfinish,.pkline + .pkline");
  await p.tap('[data-panel="tools"]');
  assert.equal(await p.locator("[data-pkrebuy],[data-pkcancel],[data-mplobby]").count(),0);
  await p.tap("#pkDismiss");
  for(const [width,height] of [[320,568],[844,390],[1300,820]]){
    await p.setViewportSize({width,height});
    assert.ok(await p.locator("#mpBody").evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  }
  const status=await (await fetch(root+"/server.json")).json();
  assert.equal(status.rooms,0);assert.equal(status.remotes,0);
  await p.tap("#mpLeave");await p.tap("#modeOnline");await p.tap("#mpCreate");await p.waitForSelector("#mpRoom.on");
  assert.match(await p.innerText("#mpCodeTxt"),/^\d{4}$/);assert.equal(await p.isVisible("#cupCount"),false);
  await p.tap("#mpLeave");assert.deepEqual(errors,[]);
});
