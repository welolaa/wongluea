"use strict";
// Optional browser integration test. Uses an existing Playwright installation and Chromium.
// Run with node --test tools/test-phone-rtc.cjs. No production packages are required.
const {test}=require("node:test");
const {once}=require("node:events");
const assert=require("node:assert/strict");
let chromium;
try{chromium=require("playwright").chromium}catch(e){if(e.code!=="MODULE_NOT_FOUND")throw e}

test("direct phone LAN handles private tables and survives pairing service loss",{
  skip:!chromium&&"requires Playwright Chromium",timeout:45000
},async t=>{
  const app=require("../server/server.js");
  const wire=[],issues=[],sockets=new Set();
  const browser=await chromium.launch();
  t.after(async()=>{
    await browser.close();
    for(const s of sockets)s.destroy();
    app.close();
  });
  app.listen(0,"127.0.0.1");
  await once(app,"listening");
  const origin="http://127.0.0.1:"+app.address().port;
  app.on("upgrade",(req,s)=>{
    if(!req.url.includes("phone=1"))return;
    sockets.add(s);
    s.on("close",()=>sockets.delete(s));
  });
  async function open(width,height){
    const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
    p.setDefaultTimeout(12000);
    p.on("pageerror",err=>issues.push(err.message));
    p.on("websocket",ws=>ws.on("framesent",frame=>{
      const d=JSON.parse(frame.payload);
      wire.push(d.t);
      for(const key of Object.keys(d))
        if(!["t","host","locked","code","count","playing","monitor","id","sdp"].includes(key))issues.push(key);
    }));
    await p.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await p.goto(origin,{waitUntil:"domcontentloaded"});
    await p.waitForSelector("#entry.on #enterGame:enabled");
    return p;
  }
  const a=await open(390,844),b=await open(360,800),c=await open(430,780);
  const all=[a,b,c];
  const join=async(p,name,host=false,pin="1234",resume=null)=>p.evaluate(async args=>{
    try{
      window.err="";
      window.r=await window.WLNet.join("wl-5246",{...args,lan:"phone",night:1,alibi:1,listed:true,onTableError:e=>{window.err=e;console.error("table "+e)}});
      r.onPeers(()=>{},e=>window.err=e.code);return "ready";
    }catch(e){return e.code||e.message}
  },{name,host,pin,resume});
  const count=async()=> (await (await fetch(origin+"/server.json")).json()).rooms;
  const wait=async fn=>{for(let i=0;i<100;i++){if(await fn())return;await new Promise(r=>setTimeout(r,90))}throw Error("wait time")};
  const synced=fn=>Promise.all(all.map(p=>p.waitForFunction(fn)));
  for(const p of all)await p.waitForFunction(()=>!!window.WLPhone&&!!window.WLNet);
  assert.equal(await join(a,"เจ้าบ้าน",true),"ready");assert.equal(await count(),1);assert.equal(await join(b,"ขนม",false,"0000"),"wrong_pin");assert.equal(await join(b,"เจ้าบ้าน"),"name_taken");
  assert.equal(await join(b,"ขนม"),"ready");assert.equal(await join(c,"แมว"),"ready");await synced(()=>r.peers().length===3);
  await a.evaluate(()=>r.presence({st:{g:"lobby",v:2,msg:"ทดสอบ🎉".repeat(500)}}));
  await b.waitForFunction(()=>r.peers().find(p=>p.presence.r==="host").presence.st?.msg==="ทดสอบ🎉".repeat(500));
  await a.evaluate(()=>r.play("monitor",{names:["โฮสต์","ผู้เล่น"],sb:5,bb:10,minutes:15,dealer:0,hand:1}));
  await synced(()=>r.table?.monitor);
  await a.evaluate(()=>r.play("desk",{op:"lobby"}));await synced(()=>!r.table);
  await a.evaluate(()=>r.play("nightStart",{game:"alibi",players:r.peers().map(p=>p.peer)}));
  await synced(()=>r.table?.night);
  const views=await Promise.all(all.map(p=>p.evaluate(()=>r.table.mine)));
  assert.equal(views.filter(v=>v.agent&&!v.place&&!v.role).length,1);assert.equal(views.filter(v=>!v.agent&&v.place!=null&&v.role).length,2);
  await a.evaluate(()=>r.play("nightAct",{op:"lobby",seq:r.table.seq}));await synced(()=>!r.table);
  await a.evaluate(()=>r.play("start",{reset:true}));
  await synced(()=>r.table?.hands);
  const hands=await Promise.all(all.map(p=>p.evaluate(()=>[r.peers().find(p=>p.isMe).peer,r.table.hands])));
  for(const [id,h] of hands){assert.deepEqual(Object.keys(h),[id]);assert.equal(h[id].length,2)}
  assert.equal(new Set(hands.flatMap(([id,h])=>h[id])).size,6);
  assert.equal(await a.evaluate(()=>WLNet.seat()),null);const seat=await b.evaluate(()=>WLNet.seat());assert.equal(seat.lan,"phone");
  await wait(()=>sockets.size===1);
  for(const s of sockets)s.destroy();
  await wait(async()=>await count()===0);await b.evaluate(()=>r.rename("ใหม่"));
  await a.waitForFunction(()=>r.peers().some(p=>p.presence.nm==="ใหม่"));
  assert.equal(await count(),0);assert.equal(await b.evaluate(()=>r.connected()),true);
  await wait(async()=>await count()===1);
  assert.equal(await join(b,"ใหม่",false,"",seat.resume),"ready");
  assert.deepEqual(await b.evaluate(()=>r.table.hands),hands[1][1]);
  await a.close();await wait(async()=>await count()===0);await c.waitForFunction(()=>window.err==="room_closed");
  assert.deepEqual(issues,[]);assert.ok(wire.every(t=>["dial","host","offer","answer","info"].includes(t)));

  assert.ok(wire.includes("offer")&&wire.includes("answer"));
});
