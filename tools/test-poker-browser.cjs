"use strict";
const {test}=require("node:test"),{once}=require("node:events"),assert=require("node:assert/strict");
let chromium;
try{chromium=require("playwright").chromium}catch(e){if(e.code!=="MODULE_NOT_FOUND")throw e}

test("live Hold'em table on phones and desktop", {timeout:80000,skip:!chromium&&"requires Chromium"},async t=>{
  const app=require("../server/server.js"),errors=[];
  const browser=await chromium.launch({args:["--mute-audio"]});
  t.after(async()=>{
    await Promise.all(browser.contexts().map(async c=>c.pages()[0]?.locator("#mpLeave").evaluate(el=>el.click(),null,{timeout:500}).catch(()=>{})));
    await browser.close();app.close();
  });
  app.listen(0,"127.0.0.1");await once(app,"listening");
  const root="http://127.0.0.1:"+app.address().port;
  async function guest(name,i){
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
    p.setDefaultTimeout(5500);
    p.on("pageerror",e=>errors.push(e.message));
    await p.route("**/*",r=>new URL(r.request().url()).origin===root?r.continue():r.abort());
    await p.goto(root,{waitUntil:"domcontentloaded"});
    await p.waitForSelector("#entry.on #enterGame:enabled");
    await p.tap("#catToggle");
    await p.tap('[data-cat="'+[8,17,2,4,7,9,11,14][i]+'"]');
    await p.fill("#entryName",name);await p.tap("#enterGame");
    await p.tap("#modeOnline");
    return p;
  }
  const pages=await Promise.all(["แมวส้ม","ขิง","ฟ้า","มะนาว","มะลิ","พลอย","นุ่น","ลุงแมว"].map(guest));
  const host=pages[0];
  await host.tap("#mpCreate");await host.waitForSelector("#mpRoom.on");
  const code=await host.innerText("#mpCodeTxt");
  await Promise.all(pages.slice(1).map(async p=>{
    await p.fill("#mpCodeIn",code);await p.tap("#mpJoinBtn");await p.waitForSelector("#mpRoom.on");
  }));
  await host.waitForFunction(n=>document.querySelectorAll("#mpPlayers .chip").length===n,pages.length);
  await host.tap("#mpBody .gameCover[data-shelf=poker]");
  await host.tap('[data-pkcfg="seconds"][data-value="60"]');
  await host.tap("[data-pkstart]");
  await Promise.all(pages.map(p=>p.waitForSelector('.pkdesk')));
  async function acting(sel=".pkact [data-pkact]:enabled"){
    return Promise.any(pages.map(p=>p.waitForSelector(sel).then(()=>p)));
  }
  async function play(sel){
    const page=await acting(sel);
    await page.tap(sel);
    await page.waitForSelector(".pkact",{state:"detached"});
  }
  const first=await acting();
  assert.notEqual(first,host);
  assert.equal(await first.locator(".pkspot .catFace").count(),pages.length);
  assert.equal(await first.innerText(".pkspot.s0 b"),"คุณ");
  assert.equal(await first.locator(".pkhand .pcard.back").count(),2);
  await host.tap("[data-pkplan]");
  await host.waitForSelector('[data-pkplan][aria-pressed=true]');
  await first.tap("[data-pkpeek]");
  await first.tap("[data-pkraisebox]");
  assert.equal(await first.locator(".pkhand .pcard:not(.back)").count(),2);
  for(const [width,height] of [[320,568],[375,667],[390,844],[844,390],[1280,720]]){
    await first.setViewportSize({width,height});
    const fit=await first.evaluate(()=>{
      const frame=document.querySelector("#mpBody"),table=document.querySelector(".pkfelt").getBoundingClientRect();
      const seats=Array.from(document.querySelectorAll(".pkspot"),b=>b.getBoundingClientRect());
      const slots=Array.from(document.querySelectorAll(".pkblank"),b=>b.getBoundingClientRect());
      const inside=r=>r.left>=table.left-1&&r.right<=table.right+1&&r.top>=table.top-1&&r.bottom<=table.bottom+1;
      const cross=(a,b)=>Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>1;
      return [frame.scrollWidth<=frame.clientWidth+1,frame.scrollHeight<=frame.clientHeight+1,
        seats.every(inside),slots.every(r=>r.width>=29&&inside(r)),
        !seats.some((a,i)=>seats.slice(i+1).concat(slots).some(b=>cross(a,b)))];
    });
    assert.deepEqual(fit,[true,true,true,true,true],width+" x "+height+" table");
  }
  await first.setViewportSize({width:390,height:844});
  await first.fill("#pkAmount","19");assert.ok(await first.isDisabled("#pkCommit"));
  await first.fill("#pkAmount","34");assert.equal(await first.inputValue("#pkRange"),"34");
  await first.press("#pkRange","ArrowRight");assert.equal(await first.inputValue("#pkAmount"),"35");
  await first.tap(".pkopts [data-pkto]:nth-child(3)");assert.equal(await first.inputValue("#pkAmount"),"35");
  await first.tap(".pkopts [data-pkto]:nth-child(2)");assert.equal(await first.inputValue("#pkAmount"),"23");
  await first.tap("#pkCommit");await first.waitForSelector("#pkCommit",{state:"detached"});
  await host.waitForSelector('[data-pkplan][aria-pressed=false]');
  assert.match(await host.innerText("[data-pkplan]"),/23/);
  await host.tap("[data-pkplan]");
  // Seats four through seven call, then the dealer's one exact pre-call runs.
  for(let i=0;i<4;i++)await play("[data-pkact=call]");
  await host.waitForFunction(()=>document.querySelector(".pkspot.s0 em").textContent==="977");
  for(let i=0;i<2;i++)await play("[data-pkact=call]");
  await host.waitForSelector(".pkboard .pcard");
  assert.equal(await host.locator(".pkboard .pcard").count(),3);
  assert.equal(await host.innerText(".pkpot b"),"184");
  assert.equal(await host.locator(".pkspot .pcard").count(),0);
  await host.tap('[data-panel="tools"]');await host.check("#pkReveal");
  await host.keyboard.press("Escape");
  assert.equal(await host.locator(".pkhand .pcard:not(.back)").count(),2);
  await host.tap("[data-pkplan]");
  for(let i=0;i<7;i++)await play("[data-pkact=check]");
  await host.waitForFunction(()=>document.querySelectorAll(".pkboard .pcard").length===4);
  const shover=await acting();
  await shover.tap("[data-pkraisebox]");await shover.tap(".pkopts [data-pkto]:last-child");
  await shover.tap("#pkCommit");
  for(let i=0;i<7;i++)await play(".pkact [data-pkact=allin]");
  await host.waitForSelector(".pkspot.shown");
  assert.equal(await host.locator(".pkspot.shown").count(),8);
  await host.waitForSelector(".pkfinish",{timeout:13000});
  assert.equal(await host.locator(".pkboard .pcard").count(),5);
  assert.equal(await host.locator(".best5").count(),5);
  assert.ok(await host.locator(".pkspot.won").count()>0);
  assert.equal(await host.innerText(".pkpot b"),"8,000");
  assert.deepEqual(errors,[]);
});
