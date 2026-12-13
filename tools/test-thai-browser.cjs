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
