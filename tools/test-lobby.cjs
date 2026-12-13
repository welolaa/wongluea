"use strict";
const {test}=require("node:test"),{once}=require("node:events"),assert=require("node:assert/strict");
// Exercise the real dealer and room protocol, including requests the UI never sends.
function lobbyHarness(t){
  const {createRooms}=require("../room-core"),{guestView}=require("../net");
  const {Table}=require("../server/poker");
  const clients=new Set();
  let serial=0;
  const service=createRooms({clients,Table,guestView,standings:()=>[],token:()=>String(++serial)});
  const code="2604";
  function join(name,opts={}){
    const ws={readyState:1,send(raw){this.last=JSON.parse(raw);if(this.last.t==="joined")this.key=this.last.resume}};
    ws.post=d=>service.receive(ws,d);
    ws.play=(cmd,rev,plan)=>ws.post({t:"table",cmd,rev,plan});
    clients.add(ws);
    ws.post({t:"join",name,code,lobbies:1,party:1,reconnect:true,...opts});
    return ws;
  }
  t.after(()=>{
    for(const room of service.rooms.values()){
      room.table?.stop();
      for(const m of room.members.values()){clearTimeout(m.expire);clearTimeout(m.promote)}
    }
  });
  return {join,drop:ws=>service.leave(ws,false),list:()=>service.directory()[0]};
}

test("only the host may start a valid waiting table with the current roster",t=>{
  const {join,list}=lobbyHarness(t);
  const plan={seats:3,bots:2,onFull:false,start:2000,sb:10,seconds:60};
  for(const invalid of [{seats:1},{seats:7},{bots:-1},{seats:2.5},{onFull:"false"}]){
    assert.equal(join("A",{host:true,pokerLobby:{...plan,...invalid}}).last.code,"lobby_seats");
  }
  const a=join("A",{host:true,pokerLobby:plan});
  const old=a.last.pokerLobby.rev;
  a.play("lobbyDeal",old);
  assert.equal(a.last.code,"lobbyChanged");
  const b=join("B"),rev=b.last.pokerLobby.rev;
  assert.notEqual(old,rev);
  assert.deepEqual(list(),{code:"2604",host:"A",count:2,locked:false,playing:false,
    pokerLobby:{seats:3,onFull:false,bots:2,sb:10,start:2000,full:false}});
  assert.equal(b.last.table,undefined);
  for(const cmd of ["lobbySetup","lobbyCancel","lobbyDeal","start","nightStart","monitor"]){
    b.play(cmd,rev,plan);
    assert.equal(b.last.t,"tableError");assert.equal(list().playing,false);
  }
  a.post({t:"pres",p:{st:{g:"wheel"}}});
  a.play("start",rev);
  a.play("lobbyDeal",old);
  assert.equal(list().playing,false);
  a.play("lobbyDeal",rev);
  assert.equal(list().playing,true);
  assert.equal(a.last.table.seat.length,4);assert.equal(a.last.table.start,2000);
  assert.equal(a.last.table.bbAmt,20);assert.equal(a.last.table.seconds,60);
  assert.deepEqual(Object.keys(a.last.table.hands),[a.id]);
  assert.deepEqual(Object.keys(b.last.table.hands),[b.id]);
  assert.equal(join("late").last.code,"lobby_playing");
  a.play("cancel",a.last.table.rev);
  a.play("lobby",a.last.table.rev);
  assert.equal(list().pokerLobby,undefined);
  assert.equal(list().playing,false);
  assert.equal(a.last.saved,true);
});

test("offline seats are held, auto-deal waits for real people and explicit leave frees a seat",t=>{
  const {join,drop,list}=lobbyHarness(t);
  const plan={seats:3,bots:1,onFull:true};
  const a=join("A",{host:true,pokerLobby:plan}), b=join("B");
  a.play("lobbyDeal",b.last.pokerLobby.rev);
  assert.equal(list().playing,false);
  drop(b);
  const c=join("C");
  assert.deepEqual(c.last.pokerLobby.offline,[b.id]);
  assert.equal(list().count,2);assert.equal(list().pokerLobby.full,true);
  assert.equal(join("D").last.code,"lobby_full");
  c.post({t:"leave"});
  assert.equal(list().pokerLobby.full,false);
  const next=join("D");
  assert.equal(list().playing,false);
  const back=join("B",{resume:b.key});
  assert.equal(back.id,b.id);assert.equal(list().playing,true);
  assert.deepEqual(back.last.table.seat,[a.id,b.id,next.id,"bot0"]);
  assert.equal(back.last.table.h,1);
  assert.equal(back.last.table.auto,false);
  assert.equal(next.last.pokerLobby,undefined);
});

test("an existing room can open and cancel a waiting table while retaining its code",t=>{
  const {join,list}=lobbyHarness(t);
  const a=join("A",{host:true}),b=join("B"),c=join("C");
  const plan={seats:3,bots:0,onFull:false};
  a.play("lobbySetup",0,{...plan,seats:2});
  assert.equal(a.last.code,"lobbySeats");
  a.play("lobbySetup",0,plan);
  assert.equal(list().playing,false);
  assert.equal(list().pokerLobby.full,true);
  assert.equal(join("D").last.code,"lobby_full");
  a.play("lobbyCancel",b.last.pokerLobby.rev);
  assert.equal(list().pokerLobby,undefined);
  assert.equal(c.last.pres[a.id].st.g,"lobby");
  assert.equal(list().code,"2604");
  a.play("lobbySetup",0,{...plan,onFull:true});
  assert.equal(list().playing,true);
  assert.equal(c.last.table.seat.length,3);
});

let chromium;
try{chromium=require("playwright").chromium}catch(e){if(e.code!=="MODULE_NOT_FOUND")throw e}

test("poker lobby joins from the directory, reloads, edits, starts manually and deals on full", {timeout:80000,skip:!chromium&&"requires Chromium"},async t=>{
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
    p.setDefaultTimeout(7500);
    p.on("pageerror",e=>{errors.push(e.message);console.log(e.stack)});
    await p.route("**/*",r=>new URL(r.request().url()).origin===root?r.continue():r.abort());
    await p.goto(root,{waitUntil:"domcontentloaded"});
    await p.waitForSelector("#entry.on #enterGame:enabled");
    await p.tap("#catToggle");
    await p.tap('[data-cat="'+[8,17,2][i]+'"]');
    await p.fill("#entryName",name);await p.tap("#enterGame");
    await p.tap("#modeOnline");
    return p;
  }
  const [host,b,c]=await Promise.all(["ริก","นิว","ฟิล์ม"].map(guest));
  await host.waitForSelector("#pkOpenLobby");
  await host.tap("#pkOpenLobby");
  await host.selectOption("#pkPeople","4");
  await host.selectOption("#pkRobots","2");
  await host.selectOption("#pkStack","2000");
  await host.check("#pkNeedPin");
  await host.fill("#pkPass","123");await host.tap("#pkCreateLobby");
  await host.waitForSelector("#pkPlanError:not([hidden])");
  const pin=String(require("node:crypto").randomInt(1000,10000));
  await host.fill("#pkPass",pin);
  await host.tap("#pkCreateLobby");
  await host.waitForSelector(".pkWaiting");
  const code=await host.innerText("#mpCodeTxt");
  const pick='[data-room="'+code+'"]';
  assert.equal(await host.isDisabled("[data-pklobbystart]"),true);
  await b.check("#mpPokerOnly");
  await b.waitForSelector(pick);
  await b.locator(pick).scrollIntoViewIfNeeded();
  assert.match(await b.innerText(pick),/1\/4 คน/);
  await b.tap(pick);
  await b.fill("#mpPin",pin);await b.tap("#mpJoinBtn");
  await b.waitForSelector(".pkWaiting");
  await host.waitForSelector("[data-pklobbystart]:enabled");
  assert.equal(await b.locator("[data-pklobbystart],[data-pkedit]").count(),0);
  await host.reload({waitUntil:"domcontentloaded"});
  await host.waitForSelector("[data-pklobbystart]:enabled");
  await b.reload({waitUntil:"domcontentloaded"});
  await b.waitForSelector(".pkWaiting");
  await host.waitForSelector("[data-pklobbystart]:enabled");
  await host.tap("[data-pkedit]");
  await host.selectOption("#pkPeople","6");
  await host.tap("#pkCreateLobby");
  await b.waitForSelector(".pkWaiting .seats8");
  await b.tap("[data-pkrename]");
  await b.fill("#mpRenameInput","ฟ้า");
  await b.tap("#mpRenameSave");
  await host.waitForSelector('.pkWaiting .pkspot:has-text("ฟ้า")');
  await b.setViewportSize({width:320,height:690});
  await host.setViewportSize({width:1280,height:820});
  await host.tap("[data-pklobbystart]");
  await Promise.all([host,b].map(p=>p.waitForSelector(".pkdesk")));
  await c.waitForSelector(pick+":disabled");
  assert.equal(await host.locator(".pkfelt .pkspot").count(),4);
  await b.tap("#mpLeave");await host.tap("#mpLeave");
  await c.tap("#mpCreate");
  await c.tap(".gameCover[data-shelf=poker]");
  await c.tap("[data-pkwait]");await c.tap("#pkCreateLobby");
  await c.tap("[data-pkcancelwait]");
  await c.tap(".gameCover[data-shelf=poker]");await c.tap("[data-pkwait]");
  await c.selectOption("#pkPeople","2");
  await c.tap('#pkLobbyForm [value="full"]');await c.tap("#pkCreateLobby");
  await c.waitForSelector(".pkWaiting");
  const autoCode=await c.innerText("#mpCodeTxt");
  await host.tap('[data-room="'+autoCode+'"]');
  await Promise.all([host,c].map(p=>p.waitForSelector(".pkdesk")));
  assert.equal(await c.locator(".pkfelt .pkspot").count(),2);
  assert.deepEqual(errors,[]);
});
