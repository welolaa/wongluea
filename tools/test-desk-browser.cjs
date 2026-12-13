"use strict";
// Optional. Uses the locally installed Playwright and does not contact the public site.
const {test}=require("node:test"),{once}=require("node:events");
const assert=require("node:assert/strict");
let chromium;
try{chromium=require("playwright").chromium}catch(e){if(e.code!=="MODULE_NOT_FOUND")throw e}
test("physical poker from Online on two screens, reload, showdown and next hand without creating a room",{
  timeout:40000,skip:!chromium&&"requires Playwright Chromium"
},async t=>{
  const app=require("../server/server.js");
  const browser=await chromium.launch({args:["--mute-audio"]});
  t.after(async()=>{await browser.close();app.close()});
  app.listen(0,"127.0.0.1");await once(app,"listening");
  const root="http://127.0.0.1:"+app.address().port,errors=[];
  async function screen(width,height){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
    page.setDefaultTimeout(7000);
    page.on("pageerror",e=>errors.push(e.message));
    await page.context().route("**/*",r=>new URL(r.request().url()).origin===root?r.continue():r.abort());
    await page.goto(root,{waitUntil:"domcontentloaded"});
    return page;
  }
  const tablet=await screen(1080,820),phone=await screen(390,844);
  async function online(page,name){
    await page.waitForSelector("#entry.on #enterGame:enabled");
    assert.equal(await page.locator("#entry .deskHome, #mode .deskHome").count(),0);
    await page.fill("#entryName",name);await page.tap("#enterGame");
    await page.tap("#modeOnline");
    await page.waitForSelector("#mpJoin.on #onlineDesk");
    assert.equal(await page.locator("#mpJoin").evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  }
  await Promise.all([online(tablet,"จอใหญ่"),online(phone,"มือถือ")]);
  await phone.tap("#mpBackMode");await phone.tap("#modeLan");
  await phone.waitForSelector("#mpJoin.on.local");
  assert.equal(await phone.isVisible("#onlineDesk"),false);
  await phone.goto(root+"/?room=1234",{waitUntil:"domcontentloaded"});
  await phone.waitForSelector("#mpJoin.on");
  assert.equal(await phone.innerText("#mpJoinTitle"),"เข้าห้อง 1234");
  assert.equal(await phone.isVisible("#onlineDesk"),false);
  await phone.tap("#mpBackMode");await phone.waitForSelector("#mpJoin.on #onlineDesk");
  const play=key=>tablet.tap("[data-live="+key+"]");
  const input=key=>phone.tap("[data-live="+key+"]");
  const cards=async list=>{for(const c of list)await phone.tap('#lcDeck [data-lcvalue="'+c+'"]')};
  const waitForBoard=label=>phone.waitForFunction(expected=>
    document.querySelector("#padWrap [data-live=board]")?.textContent===expected,label);
  const status=async()=>(await fetch(root+"/server.json")).json();

  await tablet.tap("#mpJoin.on [data-desk-start]");
  await tablet.tap(".deskCount [data-op='3']");
  for(const [i,n] of ["บีม","ต้น","แมว"].entries())await tablet.fill("#seatName"+i,n);
  await tablet.tap(".deskNext");
  await tablet.tap(".deskNext");
  await tablet.tap("#lmStart");await tablet.waitForSelector(".liveBoard");
  assert.equal((await status()).remotes,0);
  await play("pair");
  const code=await tablet.innerText("#deskPair .pin");
  await phone.tap("#mpJoin.on [data-desk-join]");
  await phone.fill("#padCode",code);await phone.tap("#padJoin button");
  await tablet.waitForSelector("[data-live=allow]");
  assert.equal(await phone.innerText("#padWrap .pin"),await tablet.innerText("#deskPair .pin"));
  await play("allow");await input("board");
  assert.equal(await phone.getAttribute("#lcSnap","capture"),"environment");
  // Use the application's own card art to exercise the photo path without a camera.
  const photo=await phone.locator('#lcDeck [data-lcvalue="As"]').screenshot();
  await phone.setInputFiles("#lcUpload",{name:"card.png",mimeType:"image/png",buffer:photo});
  await phone.waitForSelector("#lcPhoto:visible");
  await phone.tap("#lcDiscard");
  await cards(["As","Ks","Qs"]);await phone.tap("#lcPublish");
  await waitForBoard("เปิดเทิร์น");
  assert.ok(await phone.locator(".padCards .lcCard b").first().evaluate(
    el=>getComputedStyle(el).color===getComputedStyle(el.parentElement).color
  ));
  await phone.reload({waitUntil:"domcontentloaded"});await waitForBoard("เปิดเทิร์น");
  await tablet.reload({waitUntil:"domcontentloaded"});await play("resume");
  await tablet.waitForSelector(".linkPhone[data-ready=true]");await waitForBoard("เปิดเทิร์น");
  for(const [card,next] of [["Js","เปิดริเวอร์"],["Ts","แก้ไพ่กลาง"]]){
    await input("board");await cards([card]);await phone.tap("#lcPublish");await waitForBoard(next);
  }
  await input("judge");
  await phone.tap('[data-lcplayer="0"]');await cards(["2s","3s"]);
  await phone.tap('[data-lcplayer="1"]');await cards(["4s","5s"]);
  await phone.tap("#lcPublish");await phone.waitForSelector("[data-live=reopen]");
  await play("save");await tablet.tap("#lmForm button[type=submit]");
  await phone.getByRole("heading",{name:/มือ 2/}).waitFor();
  assert.equal((await status()).rooms,0);
  // The original grant never included the scoring / bet controls.
  assert.equal(await phone.locator(".floorCtl").count(),0);
  await input("leave");await tablet.waitForSelector(".linkPhone[data-ready=false]");
  await play("pair");
  await phone.goto(await tablet.getAttribute("#deskLocal","href"),{waitUntil:"domcontentloaded"});
  await play("staff");
  await phone.tap('[data-player="0"]');
  await phone.fill(".floorPlay input","300");
  await phone.tap('[data-op="raise"]');
  await tablet.getByText("บีม · เกเป็น 300",{exact:true}).first().waitFor();
  await phone.tap('[data-op="call"]');
  await phone.waitForFunction(()=>document.querySelector(".floorRead span")?.textContent.includes("คอล 300"));
  await phone.tap('[data-op="clock"]');
  await tablet.waitForFunction(()=>document.querySelector("#lmKicker").textContent.includes("แมว"));
  await phone.tap('[data-op="fold"]');
  await tablet.waitForFunction(()=>document.querySelector(".floorTicker").textContent.includes("หมอบ"));
  await phone.tap('[data-op="eraseNote"]');
  await phone.waitForFunction(()=>document.querySelector(".floorRead span")?.textContent.includes("คอล 300"));
  await phone.tap('[data-op="gag"]');await tablet.waitForSelector(".laMeme");
  await phone.tap('[data-op="silence"]');await tablet.waitForSelector(".laMeme",{state:"detached"});
  await phone.tap('[data-player="0"]');await phone.tap('[data-op="win"]');
  await phone.check("input[name=bluff]");await phone.tap("#lmForm button[type=submit]");
  await phone.getByRole("heading",{name:/มือ 3/}).waitFor();
  await play("log");await tablet.getByText("ไก่กองโต",{exact:true}).waitFor();
  const png=tablet.waitForEvent("download");
  await tablet.tap("[data-op=poster]");assert.equal(await (await png).failure(),null);
  await tablet.tap('[data-replay="0"]');await tablet.tap('[data-op="next"]');
  await tablet.waitForSelector("#playFrame");await tablet.tap("#lmClose");
  await play("operator");await tablet.tap('#lmForm [data-player="1"]');
  await tablet.fill("#lmForm .floorPlay input","400");await tablet.tap('#lmForm [data-op="raise"]');
  await phone.waitForFunction(()=>document.querySelector(".floorRead span")?.textContent.includes("400"));
  await tablet.tap("#lmClose");
  await input("leave");await tablet.waitForSelector(".linkPhone[data-ready=false]");
  await tablet.tap("#mpLeave");await play("park");await tablet.waitForSelector("#mpJoin.on");
  assert.match(await tablet.innerText("#onlineDesk small"),/เล่นต่อ/);
  await phone.waitForSelector("#mpJoin.on #onlineDesk");
  await tablet.tap("#mpJoin.on [data-desk-start]");await play("resume");
  await play("pair");
  const link=await tablet.getAttribute("#deskLocal","href");
  assert.ok(link.startsWith(root+"/#pad="));
  const opened=tablet.context().waitForEvent("page");
  await tablet.tap("#deskLocal");
  const other=await opened;
  await tablet.waitForSelector("[data-live=allow]");
  await tablet.tap("#deskPair [data-live=close]");await other.waitForSelector("#padCode");
  assert.equal((await status()).remotes,0);
  // A new table is only a draft until the operator explicitly starts it.
  await tablet.tap("#mpLeave");await play("end");await play("end");
  await tablet.tap("#mpJoin.on [data-desk-start]");
  await tablet.tap(".deskCount [data-op='4']");
  for(const [i,n] of ["บีม","ริก","ฟ้า","ปิง"].entries())await tablet.fill("#seatName"+i,n);
  await tablet.tap(".deskNext");
  await tablet.selectOption("#lmDealer","1");
  await tablet.tap('#deskPlan [data-lcseat="0"]');await tablet.tap('#deskPlan [data-lcseat="1"]');
  assert.equal(await tablet.inputValue("#lmDealer"),"0");
  await tablet.tap(".deskNext");
  assert.equal((await status()).remotes,0);
  await play("preparePhone");
  await phone.goto(await tablet.getAttribute("#deskLocal","href"),{waitUntil:"domcontentloaded"});
  await play("allow");await phone.waitForSelector(".deskLineup");
  assert.equal(await phone.locator("[data-live=startDesk]").count(),0);
  await input("leave");
  await tablet.waitForFunction(()=>document.querySelector("#deskConnect button")?.textContent.includes("เชื่อม"));
  await play("preparePhone");
  await phone.goto(await tablet.getAttribute("#deskLocal","href"),{waitUntil:"domcontentloaded"});
  await play("staff");await phone.waitForSelector("[data-live=startDesk]");
  assert.equal(await tablet.evaluate(()=>window.MeowTable.read("table")),null);
  assert.equal(await tablet.evaluate(()=>window.MeowTable.read("tablet")),null);
  assert.equal(await phone.locator(".floorCtl").count(),0);
  await input("startDesk");await phone.waitForSelector(".floorCtl");
  await tablet.waitForSelector(".liveBoard");
  assert.equal((await status()).rooms,0);
  assert.ok((await tablet.innerText(".lmPot")).includes("15"));
  const note=async(id,a,v)=>{
    await phone.tap('[data-player="'+id+'"]');
    if(v)await phone.fill(".floorPlay input",String(v));
    await phone.tap('[data-op="'+a+'"]');
    await phone.waitForFunction(()=>document.querySelector(".padNote")?.textContent.includes("อัปเดต"));
  };
  const pick=async list=>{
    for(const card of list){
      await phone.tap('#lcDeck [data-lcsuit="'+card[1]+'"]');
      await cards([card]);
    }
  };
  const board=async list=>{await input("board");await pick(list);await phone.tap("#lcPublish")};
  await note(3,"raise",50);await note(0,"call");await note(1,"fold");await note(2,"call");
  await board(["Ad","Kd","7c"]);await waitForBoard("เปิดเทิร์น");
  await note(2,"check");await note(3,"raise",100);await note(0,"raise",300);
  await note(2,"fold");await note(3,"call");
  await board(["2h"]);await waitForBoard("เปิดริเวอร์");
  await note(3,"allin",650);await note(0,"call");
  assert.match(await tablet.innerText(".lmPot"),/2,055/);
  await input("duel");
  await phone.tap('[data-lcplayer="0"]');await pick(["Ks","Kh"]);
  await phone.tap('[data-lcplayer="3"]');await pick(["As","Ah"]);
  await phone.tap("#lcPublish");await tablet.waitForSelector(".laDuel");
  assert.match(await tablet.innerText(".laDuel"),/2\.3%/);
  await input("countRiver");await tablet.waitForSelector(".laCount");
  await waitForBoard("ใส่ริเวอร์ที่เปิด");
  assert.equal(await tablet.evaluate(()=>window.MeowTable.read("table").p.board.length),4);
  await board(["Kc"]);await tablet.waitForSelector(".lcScores",{timeout:2300});
  assert.match(await tablet.innerText(".lcScores .top"),/ริก/);
  await phone.tap('[data-op="save"]');await phone.fill('#lmForm [name=pot]',"2055");
  await phone.tap("#lmForm button[type=submit]");
  await phone.getByRole("heading",{name:/มือ 2/}).waitFor();
  assert.equal(await tablet.evaluate(()=>window.MeowTable.read("table").p.history[0].pot),2055);
  await input("leave");await tablet.waitForSelector(".linkPhone[data-ready=false]");
  assert.deepEqual(errors,[]);
});
