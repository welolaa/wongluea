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
    await p.tap("#catToggle");
    await p.tap('[data-cat="'+({360:8,390:17,412:2,375:4})[width]+'"]');
    await p.fill("#entryName",name);await p.tap("#enterGame");
    return p;
  }
  const pages=await Promise.all(["นุ่น","ลูกแก้ว","ที","โกโก้"].map((name,i)=>guest(name,[360,390,412,375][i])));
  const host=pages[0];
  const position=(p,sel)=>p.locator(sel).evaluate(e=>getComputedStyle(e).backgroundPosition);
  const firstCat=await position(host,"#myCat");
  await host.tap("#editMe");
  assert.equal(await host.locator("#catGrid button").count(),20);
  assert.equal(await host.getAttribute('[data-cat="8"]',"aria-pressed"),"true");
  const positions=await host.locator("#catGrid .catFace").evaluateAll(items=>items.map(e=>getComputedStyle(e).backgroundPosition));
  assert.equal(new Set(positions).size,20);
  assert.equal(firstCat,positions[7]);
  await host.tap("#shuffleCat");
  assert.notEqual(await position(host,"#catPreview"),firstCat);
  await host.tap("#entryBack");assert.equal(await position(host,"#myCat"),firstCat);
  await host.tap("#editMe");
  for(const width of [320,1024,360]){
    await host.setViewportSize({width,height:780});
    assert.ok(await host.locator("#entry").evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    assert.ok(await host.locator("[data-cat='20']").evaluate(e=>e.clientWidth>=44&&e.clientHeight>=44));
  }
  await host.tap('[data-cat="20"]');await host.tap("#enterGame");
  await host.waitForSelector("#mode.on");
  await host.reload({waitUntil:"domcontentloaded"});await host.waitForSelector("#mode.on");
  assert.equal(await position(host,"#myCat"),positions[19]);
  assert.equal(await host.innerText("#myNick"),"นุ่น");
  await pages[3].tap("#editMe");await pages[3].tap("#guestExit");
  assert.equal(await position(pages[3],"#catPreview"),positions[0]);
  await pages[3].fill("#entryName","โกโก้");await pages[3].tap("#enterGame");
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
  assert.equal(solo.length,9);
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
  await preview(host,"#menu [data-cards=life]");
  assert.equal(await host.locator("#libList .item").count(),24);
  await host.tap("#libClose");
  await host.tap("#menu [data-go=life]");
  await host.selectOption("#life [data-life-players]","2");
  await host.tap('#life [data-life=deck][data-index="1"]');
  const questions=new Set();
  for(let i=0;i<8;i++){
    const q=await host.innerText("#life .lifeSky h2");
    questions.add(q);
    const skip=i===1;
    await host.locator(skip?"#life [data-life=pass]":"#life [data-life=pick]").first().tap();
    assert.equal(await host.locator("#life .lifeChoice").count(),0);
    assert.equal(await host.locator("#life .lifeReveal").count(),0);
    await host.tap("#life [data-life=ready]");
    assert.equal(await host.innerText("#life .lifeSky h2"),q);
    await host.locator(skip?"#life [data-life=pass]":"#life [data-life=pick]").first().tap();
    if(skip)assert.match(await host.innerText("#lifeBody"),/ข้ามข้อนี้/);
    else assert.match(await host.innerText("#life .lifeReveal span"),/คนที่ 1 · คนที่ 2/);
    await host.tap("#life [data-life=next]");
  }
  assert.equal(questions.size,8);
  await host.waitForSelector("#life [data-life-players]");
  await host.tap("#life [data-back]");
  await host.tap("#modeChange");
  await Promise.all(pages.map(p=>p.tap("#modeOnline")));
  await host.tap("#mpCreate");await host.waitForSelector("#mpRoom.on");
  const code=await host.innerText("#mpCodeTxt");
  await pages[1].waitForSelector(".roompick .catFace");
  assert.equal(await position(pages[1],".roompick .catFace"),positions[19]);
  assert.equal(await position(pages[1],"#mpInitial .catFace"),positions[16]);
  await Promise.all(pages.slice(1).map(async p=>{
    await p.fill("#mpCodeIn",code);await p.tap("#mpJoinBtn");await p.waitForSelector("#mpRoom.on");
  }));
  await host.waitForFunction(()=>document.querySelectorAll("#mpPlayers .chip").length===4);
  for(const page of pages){
    await page.waitForFunction(()=>document.querySelectorAll("#mpPlayers .catFace").length===4);
    const portraits=await page.locator("#mpPlayers .catFace").evaluateAll(nodes=>nodes.map(e=>getComputedStyle(e).backgroundPosition));
    assert.deepEqual(new Set(portraits),new Set([positions[19],positions[16],positions[1],positions[0]]));
  }
  const ids=await host.locator("#mpBody .coverGrid [data-guide]").evaluateAll(nodes=>nodes.map(b=>b.dataset.guide));
  assert.equal(ids.length,19);
  for(const id of ids)await checkGuide("#mpBody .coverGrid",id);
  const friend=pages[1];
  await host.tap("#mpBody .gameCover[data-mpgo=life]");
  await host.tap('#mpBody [data-life=deck][data-index="2"]');
  await Promise.all(pages.map(p=>p.waitForSelector("#mpBody [data-life=pick]")));
  const own="คำตอบของฉัน: <b>มีสวนหลังบ้าน</b>";
  await friend.fill("#mpBody .lifeForm input",own);
  await host.tap('#mpBody [data-life=pick][data-index="1"]');
  await friend.waitForFunction(()=>document.querySelector("[data-life-progress]").textContent.includes("1 จาก 4"));
  assert.equal(await friend.inputValue("#mpBody .lifeForm input"),own);
  await friend.tap("#mpBody .lifeForm button");
  await friend.waitForSelector("#mpBody .lifeWaiting");
  assert.ok(!(await pages[2].innerText("#mpBody")).includes(own));
  await pages[2].tap("#mpBody [data-life=pass]");
  await pages[3].tap('#mpBody [data-life=pick][data-index="1"]');
  for(const p of pages){
    await p.waitForSelector("#mpBody .lifeReveal");
    assert.ok((await p.innerText("#mpBody .lifeReveal")).includes(own));
    assert.equal(await p.locator("#mpBody .lifeReveal p").count(),2);
    assert.doesNotMatch(await p.innerText("#mpBody .lifeReveal"),/ที · |· ที/);
    assert.ok(await p.locator("#mpBody").evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  }
  await host.tap("#mpBody [data-life=next]");
  await friend.waitForSelector("#mpBody [data-life=pick]");
  assert.equal(await friend.inputValue("#mpBody .lifeForm input"),"");
  await host.tap("#mpBody [data-mplobby]");
  await friend.waitForSelector("#mpBody .coverGrid");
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
