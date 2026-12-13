"use strict";
const {test}=require("node:test"),{once}=require("node:events");
const assert=require("node:assert/strict");
const {WL_GUIDES,WL_NIGHT}=require("../data");
let chromium;
try{chromium=require("playwright").chromium}catch(e){if(e.code!=="MODULE_NOT_FOUND")throw e}

test("Thai guides, all covers, four phones and party game controls",{
  timeout:90000,skip:!chromium&&"requires Playwright Chromium"
},async t=>{
  const app=require("../server/server.js"),errors=[],seen=new Set();
  const browser=await chromium.launch({args:["--mute-audio"]});
  t.after(async()=>{await browser.close();app.close()});
  app.listen(0,"127.0.0.1");await once(app,"listening");
  const root="http://127.0.0.1:"+app.address().port;
  async function guest(name,width){
    const p=await browser.newPage({viewport:{width,height:780},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
    p.setDefaultTimeout(5000);
    p.on("pageerror",e=>errors.push(e.message));
    await p.route("**/*",r=>new URL(r.request().url()).origin===root?r.continue():r.abort());
    await p.goto(root,{waitUntil:"domcontentloaded"});
    await p.waitForSelector("#entry.on #enterGame:enabled");
    await p.fill("#entryName",name);await p.tap("#enterGame");
    return p;
  }
  const pages=await Promise.all(["นุ่น","ลูกแก้ว","ที","โกโก้"].map((name,i)=>guest(name,[360,390,412,375][i])));
  const host=pages[0];
  async function checkGuide(parent,id){
    await host.tap(parent+' [data-guide="'+id+'"]');
    await host.waitForSelector("#guideBox[open]");
    assert.match(await host.innerText("#guideTitle"),/[ก-ฮ]/,id);
    assert.match(await host.innerText("#guideQuick"),/[ก-ฮ]/,id);
    assert.equal(await host.locator("#guideSteps button").count(),WL_GUIDES[id].length,id);
    assert.ok(await host.locator("#guideBox").evaluate(e=>e.scrollWidth<=e.clientWidth+1),id);
    seen.add(id);
    await host.tap("#guideClose");
  }
  await host.tap("#modeSolo");
  const solo=await host.locator("#menu [data-guide]").evaluateAll(nodes=>nodes.map(b=>[b.dataset.guide,b.previousElementSibling.dataset.go]));
  assert.equal(solo.length,8);
  for(const [id,screen] of solo){
    await checkGuide("#menu",id);
    await host.tap('#menu [data-go="'+screen+'"]');
    await host.waitForSelector("#"+screen+".on");
    await host.tap(".screen.on [data-back]");
  }
  async function preview(p,selector,editable=false){
    await p.tap(selector);await p.waitForSelector("#lib[open]");
    assert.ok(await p.locator("#libList .item").count()>0,selector);
    assert.equal(await p.isVisible("#libAdd"),editable,selector);
    assert.equal(await p.isVisible("#allOn"),editable,selector);
    assert.equal(!!await p.locator("#libList [role=switch]").count(),editable,selector);
    for(const area of ["#lib","#libList",".screen.on>.bar"]){
      const el=p.locator(area).first();
      if(await el.count())assert.ok(await el.evaluate(e=>e.scrollWidth<=e.clientWidth+1),selector+" "+area);
    }
  }
  await preview(host,"#menu [data-cards=all]",true);await host.tap("#tabStory");
  await host.selectOption("#libGroup","2");
  assert.equal(await host.locator("#libList .grp").count(),1);
  assert.match(await host.innerText("#libList h3"),/กลาง/);
  const mine="ทดสอบการ์ดเฉพาะเครื่อง <b>ทดสอบ</b>";
  await host.tap("#libAdd summary");await host.fill("#addText",mine);await host.tap("#addCardBtn");
  await host.fill("#libSearch","เฉพาะเครื่อง");
  assert.equal(await host.locator("#libList .item").count(),1);
  assert.equal(await host.innerText("#libList .txt"),mine);
  await host.tap("#libList .item");await host.tap("#libClose");
  await preview(host,"#menu [data-cards=story]",true);
  await host.fill("#libSearch","เฉพาะเครื่อง");
  assert.equal(await host.getAttribute("#libList .item","aria-checked"),"false");
  await host.tap("#allOn");
  assert.equal(await host.getAttribute("#libList .item","aria-checked"),"true");
  await host.tap("#libClose");
  await host.tap("#menu [data-go=partySetup]");
  const original=await host.innerText("#partyHint");
  await preview(host,"#partySetup [data-cards=party]",true);
  await host.locator("#libList .item").first().tap();
  await host.tap("#libClose");
  await host.waitForFunction(text=>document.querySelector("#partyHint").innerText!==text,original);
  await host.tap("#partySetup [data-cards=party]");await host.tap("#allOn");
  await host.tap("#libClose");
  await host.waitForFunction(text=>document.querySelector("#partyHint").innerText===text,original);
  await host.tap("#partySetup [data-back]");
  for(const id of ["party","story"]){
    await host.tap('#menu [data-go="'+id+'Setup"]');
    await preview(host,".screen.on [data-cards="+id+"]",true);
    await host.tap("#libClose");
    if(id==="party")await host.tap("#partyStart");
    else{await host.tap('[data-level="1"]');await host.tap("#drawBtn")}
    const before=await host.innerText(".screen.on");
    await preview(host,".screen.on [data-cards="+id+"]");
    await host.fill("#libSearch","คำค้นที่ไม่ตรงกับใบไหนเลย");
    assert.match(await host.innerText("#libList"),/ไม่พบ/);
    await host.tap("#libClose");await host.waitForSelector("#lib",{state:"hidden"});
    assert.equal(await host.innerText(".screen.on"),before);
    await host.tap(".screen.on [data-back]");
  }
  await preview(host,"#menu [data-cards=kings]");
  assert.equal(await host.locator("#libList .item").count(),13);
  await host.keyboard.press("Escape");await host.waitForSelector("#lib",{state:"hidden"});
  await host.tap("#modeChange");
  await Promise.all(pages.map(p=>p.tap("#modeOnline")));
  await host.tap("#mpCreate");await host.waitForSelector("#mpRoom.on");
  const code=await host.innerText("#mpCodeTxt");
  await Promise.all(pages.slice(1).map(async p=>{
    await p.fill("#mpCodeIn",code);await p.tap("#mpJoinBtn");await p.waitForSelector("#mpRoom.on");
  }));
  await host.waitForFunction(()=>document.querySelectorAll("#mpPlayers .chip").length===4);
  const ids=await host.locator("#mpBody .coverGrid [data-guide]").evaluateAll(nodes=>nodes.map(b=>b.dataset.guide));
  assert.equal(ids.length,18);
  for(const id of ids)await checkGuide("#mpBody .coverGrid",id);
  const friend=pages[1];
  for(const game of ["vote","who","story"]){
    await preview(friend,"#mpBody .coverGrid [data-cards="+game+"]");
    assert.doesNotMatch(await friend.innerText("#libList"),/เฉพาะเครื่อง/);
    if(game!=="story")await friend.tap("#libClose");
  }
  await host.tap("#mpBody .shelfTabs [data-shelf=party]");
  assert.equal(await host.locator("#mpBody .coverGrid [data-cards]:visible").count(),0);
  await host.tap("#mpBody .shelfTabs [data-shelf=classic]");
  await host.tap("#mpBody .gameCover[data-shelf=story]");
  await preview(host,"#mpBody [data-setup=story] [data-cards=story]",true);
  assert.match(await host.innerText("#libList"),/เฉพาะเครื่อง/);
  await host.tap("#libClose");
  await host.tap('[data-mpstory="1"]');
  await friend.waitForSelector("#lib",{state:"hidden"});
  await host.tap('[data-mpact="draw"]');
  const drawn=await host.innerText("#mpBody .card .main");
  for(const p of [host,friend]){
    await preview(p,"#mpCards");
    assert.equal(await p.locator("#libList .grp").count(),1);
    await p.tap("#libClose");
    assert.equal(await p.innerText("#mpBody .card .main"),drawn);
    assert.equal(await p.innerText("#mpCodeTxt"),code);
  }
  await host.tap("[data-mplobby]");
  await host.tap("#mpBody .gameCover[data-shelf=poker]");
  await checkGuide("#mpBody [data-setup=poker]","monitor");
  assert.deepEqual(seen,new Set(Object.keys(WL_GUIDES)));
  await host.tap("#mpBody .shelfTabs [data-shelf=all]");
  for(const {id} of WL_NIGHT){
    await host.tap('[data-mpgo="'+id+'"]');
    await host.tap("#ngGo");
    await Promise.all(pages.map(p=>p.waitForSelector('#ngPanel[data-game="'+id+'"]')));
    for(const p of pages){
      assert.match(await p.innerText(".ngStage"),/[ก-ฮ]/,id);
      assert.doesNotMatch(await p.innerText("#ngPanel"),/undefined|NaN|\[object Object\]/,id);
      assert.ok(await p.locator("#mpBody").evaluate(el=>el.scrollWidth<=el.clientWidth+1),id);
    }
    if(id==="unique"){
      await Promise.all(pages.map(async p=>{
        await p.fill("#ngText","  ...  ");await p.tap("#ngForm button");
        assert.match(await p.innerText("#ngNote"),/คำตอบ/);
        await p.fill("#ngText","แมว");await p.tap("#ngForm button");
      }));
      await host.getByText(/ทุกคนในรอบนี้ได้ลองใหม่/).waitFor();
      await host.tap("[data-ng=skip]");
      await host.waitForSelector("#ngText");
    }
    if(id==="box"){
      await Promise.all(pages.map(p=>p.tap('[data-ng=num][data-value="0"]')));
      await host.getByText("ไม่มีคนซื้อ",{exact:false}).waitFor();
    }
    if(id==="bluff"){
      const turn=await Promise.all(pages.map(p=>p.locator("#ngRank").count()));
      const player=pages[turn.indexOf(1)];
      await player.tap("[data-ng=peek]");
      for(let i=0;i<5;i++)await player.locator("[data-ng=card]").nth(i).tap();
      assert.match(await player.innerText("#ngNote"),/4 ใบ/);
      await player.tap("[data-ng=lay]");
      await player.waitForSelector("#ngRank",{state:"detached"});
    }
    await host.tap("#ngPanel [data-ng=lobby]");
    await host.tap("#lmForm [type=submit]");
    await Promise.all(pages.map(p=>p.waitForSelector("#mpBody .coverGrid")));
    assert.deepEqual(errors,[],id);
  }
});
