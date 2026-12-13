// node tools/test-wheel.cjs with jsdom 26 on NODE_PATH. No network required.
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const html = read("index.html");
const scripts = ["data.js", "voice.js"].map(read).concat(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
const peers = new Map(), phones = [], errors = [];

class FakePeer extends EventEmitter {
  constructor(id) {
    super();
    this.id = id || "phone-" + peers.size;
    peers.set(this.id, this);
    queueMicrotask(() => this.emit("open", this.id));
  }
  connect(id) {
    const host = peers.get(id);
    const a = new EventEmitter(), b = new EventEmitter();
    for (const [src, dest, peer] of [[a,b,id], [b,a,this.id]]) {
      src.peer = peer;
      src.send = msg => {
        const copy = structuredClone(msg);
        queueMicrotask(() => dest.emit("data", copy));
      };
      src.close = () => { a.emit("close"); b.emit("close"); };
    }
    queueMicrotask(() => { host.emit("connection", b); a.emit("open"); });
    return a;
  }
  destroy() { peers.delete(this.id); }
}

const pause = () => new Promise(resolve => setTimeout(resolve, 10));
async function until(test) {
  for (let i=0; i<100; i++) {
    if (errors.length) throw errors[0];
    if (test()) return;
    await pause();
  }
  assert.fail("Timed out waiting for " + test);
}

async function join(name, code, sober=false, staleData=false, listen=false, deskSocket=null) {
  const { window:w } = new JSDOM(html, {
    url:"https://example.test/" + (code ? "?room="+code : ""),
    runScripts:"outside-only", pretendToBeVisual:true
  });
  phones.push(w);
  const find = sel => w.document.querySelector(sel);
  const click = sel => { const el=find(sel); assert.ok(el, "Missing "+sel); el.click(); };
  const result = () => find("#mpWheelResult strong")?.textContent;
  w.addEventListener("error", e => errors.push(e.error));
  w.console.error = e => errors.push(e);
  w.HTMLMediaElement.prototype.pause = () => {};
  w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, {
    get:(_,k) => k==="measureText" ? () => ({width:10}) : () => {}
  });
  w.fetch = () => Promise.reject(new Error("offline"));
  w.Peer = FakePeer;
  if(deskSocket){
    w.WebSocket=deskSocket;
    w.WLPhone={};
    w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
    w.HTMLDialogElement.prototype.close=function(){
      if(this.open){this.open=false;this.dispatchEvent(new w.Event("close"))}
    };
  }
  const calls=[],effects=[];
  if(listen){
    // Exercise the real clip index and lazy loader without a sound device.
    const lookup=new Map(), node=()=>({gain:{},connect(){},disconnect(){}});
    w.AudioContext=class {
      state="running";currentTime=0;
      createGain(){return node();}
      decodeAudioData(buf,ok){ok({key:lookup.get(Buffer.from(buf).toString("base64")),duration:.01});}
      createBufferSource(){return {...node(),playbackRate:{},stop(){},start(){const key=this.buffer.key;if(key?.fx)effects.push(key.fx);else calls.push(key);if(w._holdFX&&key?.fx)w._held=this;else queueMicrotask(()=>this.onended?.())}}}
    };
    w._indexAudio=id=>{
      if(id.startsWith("tablefx"))for(const [fx,url] of Object.entries(w.WL_CLIPS[id]))lookup.set(url.split(",")[1],{fx});
      for(const [k,[chunk,i]] of Object.entries(w.WL_AUDIO))if(chunk===id) lookup.set(w.WL_CLIPS[chunk][i].split(",")[1],k);
    };
  }
  w.localStorage.setItem("wongluea-sober", JSON.stringify(sober));
  const append = w.document.head.appendChild.bind(w.document.head);
  w.document.head.appendChild = el => {
    if (el.src && new URL(el.src).pathname==="/net.js") w.eval(read("net.js"));
    if (el.src?.includes("/data.js?")) w.eval(read("data.js"));
    if(listen&&el.src?.includes("/voice-")){
      const file=new URL(el.src).pathname.slice(1);
      w.eval(read(file));w._indexAudio(file.slice(6,-3));
    }
    if (el.onload) queueMicrotask(() => el.onload());
    return append(el);
  };
  // Hold the host's reveal until the test advances the round.
  const delay = w.setTimeout.bind(w);
  let finish;
  w.setTimeout = (fn,ms,...rest) => {
    if (ms===3400) { finish=fn; return 0; }
    return delay(fn,ms,...rest);
  };
  if(deskSocket)w.eval(read("tabletop.js"));
  for (const script of scripts) {
    w.eval(script);
    if (staleData && script===scripts[0]) {
      w.pkChipText=w.pkStartMix=w.pkNewHand=undefined;
    }
  }
  await until(()=>find("#entry.on")&&!find("#enterGame").disabled);
  if(deskSocket){
    w.eval(read("server/odds.js"));w.eval(read("server/monitor.js"));
    return {w,find,click,calls};
  }
  find("#entryName").value=name;
  click("#enterGame");
  if(!code){
    assert.ok(find("#mode.on"));
    click("#modeOnline");
  }
  assert.ok(find("#mpJoin.on"));
  assert.equal(find("#mpName").value,name);
  click(code ? "#mpJoinBtn" : "#mpCreate");
  await until(() => find("#mpRoom.on") && find(code ? "[data-mpsg], #mpWheel" : "[data-mpstory]"));
  return { w, find, click, result, calls, effects, reveal:() => { assert.ok(finish); finish(); finish=null; } };
}

async function staleLobby() {
  const host=await join("โฮสต์",null,false,true);
  const code=host.find("#mpCodeTxt").textContent;
  const guest=await join("เพื่อน",code);
  await until(() => !host.find('[data-mpgo="wheel"]').disabled);
  assert.equal(host.find("[data-pkstart]"),null);
  host.click('[data-mpgo="wheel"]');
  await until(() => guest.find("#mpWheel"));
  host.click("[data-mplobby]");
  await until(() => guest.find("[data-mpsg]"));
  host.click("[data-mpretry]");
  await until(() => host.find("[data-pkstart]"));
  assert.equal(host.find("#mpCodeTxt").textContent,code);
  assert.equal(host.find("[data-pkstart]").disabled,false);
  guest.click("#mpLeave");
  host.click("#mpLeave");
  console.log("PASS host with stale data can start wheel and reload poker in the same room");
}

async function aroundTableAudio(){
  const host=await join("โต๊ะกลาง",null,false,false,true);
  const peer=await join("มือถือ",host.find("#mpCodeTxt").textContent,false,false,true);
  let taps=0;
  Object.defineProperty(peer.w.navigator,"vibrate",{value:()=>{taps++;return true}});
  await until(()=>!host.find("[data-pkstart]").disabled);
  assert.ok(!host.find("#pkAround").checked);
  host.click("#pkAround");host.click("[data-pkstart]");
  await until(()=>peer.find("#aroundSound").checked&&host.calls.includes(host.w.PK_MIC.extra));
  assert.ok(peer.find("#aroundSound").disabled);
  assert.ok(!host.calls.includes(host.w.PK_MIC.turn));
  assert.ok(host.effects.includes("shuffle"));assert.deepEqual(peer.effects,[]);
  assert.equal(peer.calls.length,0);
  host.click('[data-pkact="call"]');
  await until(()=>taps===1&&host.calls.includes(host.w.PK_MIC.call));
  assert.equal(peer.calls.length,0);
  host.click("#mpSound");host.click("#aroundSound");
  await until(()=>!peer.find("#aroundSound").checked);
  peer.click('[data-pkact="check"]');
  await until(()=>peer.calls.includes(peer.w.PK_MIC.check)&&host.find("[data-pkdeal]"));
  host.click("#aroundSound");await until(()=>peer.find("#aroundSound").checked);
  const n=peer.calls.length;
  host.click("[data-pkdeal]");
  await until(()=>taps===2&&host.calls.includes(host.w.PK_MIC.flop));
  assert.equal(peer.calls.length,n);
  await until(()=>host.effects.filter(x=>x==="flip").length===3);
  assert.deepEqual(peer.effects,[]);
  peer.click("#mpLeave");host.click("#mpLeave");
  console.log("PASS table speaker on host only, vibration on guest, live switches in both directions");
}

async function nonInterruptingMoves(){
  const a=await join("จอกลาง",null,false,false,true);
  const b=await join("รีโมต",a.find("#mpCodeTxt").textContent,false,false,true);
  await until(()=>!a.find("[data-pkstart]").disabled);
  a.click("#pkAround");a.click("[data-pkstart]");
  await until(()=>a.calls.includes(a.w.PK_MIC.extra));
  const before=a.calls.length;
  a.w._holdFX=true;
  a.click("[data-pkpeek]");
  await until(()=>a.w._held?.buffer?.key?.fx==="flip");
  a.click('[data-pkact="call"]');
  await until(()=>b.find('[data-pkact="check"]'));
  b.click('[data-pkact="check"]');
  await until(()=>a.find("[data-pkdeal]"));
  assert.equal(a.calls.length,before);
  a.w._holdFX=false;a.w._held.onended();await pause();
  assert.equal(a.calls.length,before,"no stale action clips after sound ends");
  a.click("[data-pkdeal]");
  await until(()=>a.calls.includes(a.w.PK_MIC.flop));
  b.click("#mpLeave");a.click("#mpLeave");
  console.log("PASS uninterrupted table effect and silent online actions without stale playback");
}
async function pokerAudio(){
  const a=await join("เจ้าบ้าน",null,false,false,true);
  const b=await join("เพื่อน",a.find("#mpCodeTxt").textContent,false,false,true);
  await until(()=>!a.find("[data-pkstart]").disabled);
  for(const p of [a,b])p.w.Math.random=()=>0;
  assert.ok(a.find('[data-pkmins="10"].on'));
  for(const d of [500,5,10,25,100])a.click('[data-pkden="'+d+'"]');
  assert.ok(a.find("[data-pkstart]").disabled);
  assert.match(a.find(".pkcfg").textContent,/ยังตั้งบลายด์ไม่ได้/);
  a.click('[data-pkmins="-1"]');
  a.find("#pkMinutes").dispatchEvent(new a.w.Event("input"));
  assert.ok(a.find("[data-pkstart]").disabled);
  for(const d of [5,10,25,100,500])a.click('[data-pkden="'+d+'"]');
  a.click('[data-pkmins="10"]');
  assert.ok(!a.find("[data-pkstart]").disabled);
  a.click('[data-pksb="5"]');
  a.click("[data-pkstart]");
  await until(()=>a.calls.includes("ตาคุณครับ")&&b.calls.length>0);
  assert.ok(!b.calls.includes("ตาคุณครับ"));
  assert.ok(a.effects.includes("shuffle")&&b.effects.includes("shuffle"));
  assert.equal(b.find("[data-clock]"),null);
  assert.ok(!a.calls.concat(b.calls).some(v=>/โพดำ|โพแดง|ดอกจิก|ข้าวหลามตัด/.test(v)));
  const len=a.calls.length;
  a.click("[data-pkpeek]");a.click("[data-pkpeek]");await pause();
  a.click("[data-pkraisebox]");
  assert.equal(a.find("#pkAmount").min,"20");
  a.click("[data-pkto='30']");
  assert.equal(a.find("#pkAmount").value,"30"); // 10 + (15 in the pot + 5 to call)
  a.click("[data-pkstep='1']");
  assert.equal(a.find("#pkCommit").dataset.amt,"40");
  a.click("[data-pkraisebox]");
  assert.equal(a.calls.length,len);
  a.click('[data-clock="pause"]');await until(()=>b.find("#pkLeft").textContent.includes("พัก"));
  a.click('[data-clock="resume"]');await until(()=>!b.find("#pkLeft").textContent.includes("พัก"));
  assert.ok(a.calls.includes(a.w.PK_MIC.extra));
  assert.ok(!a.calls.includes(a.w.PK_MIC.full));
  a.click('[data-pkact="call"]');
  await until(()=>b.calls.includes("ตาคุณครับ"));
  assert.ok(a.calls.includes("คอล"));
  b.click('[data-pkact="check"]');await until(()=>a.find("[data-pkdeal]"));
  a.click("[data-pkdeal]");
  await until(()=>b.calls.includes("ฟล็อป"));
  assert.equal(b.calls.filter(v=>/โพดำ|โพแดง|ดอกจิก|ข้าวหลามตัด/.test(v)).length,0);
  a.click('[data-clock="next"]');await until(()=>b.find("#pkLeft").textContent.includes("ขึ้นมือหน้า"));
  assert.match(b.find(".pkhead").textContent,/5 \/ 10/);
  const dealerNow=a.w.Date.now;
  a.w.Date.now=()=>dealerNow()+16000;
  assert.ok(!a.calls.includes(a.w.PK_MIC.slow));
  b.click('[data-pkact="fold"]');await until(()=>a.calls.includes("ทุกคนหมอบครับ"));
  await until(()=>b.calls.includes(b.w.PK_MIC.slow));
  a.w.Date.now=dealerNow;
  assert.equal(a.calls.filter(v=>v===a.w.PK_MIC.slow).length,1);
  assert.ok(!a.calls.includes(a.w.PK_MIC.fold));
  a.click("[data-pkstart]");await until(()=>b.calls.includes("บลายด์ขึ้นแล้ว จากนี้เป็น"));
  assert.match(b.find(".pkhead").textContent,/10 \/ 20/);
  b.click("#voiceOn");const muted=b.calls.length;
  a.click("[data-pkcancel]");await until(()=>a.calls.includes("ยกเลิกมือนี้ คืนชิปทุกคน"));
  await until(()=>b.find("#mpBody").textContent.includes("ยกเลิกตานี้แล้ว"));
  assert.equal(b.calls.length,muted);
  const now=a.w.Date.now();
  a.w.Date.now=()=>now+545000;
  await until(()=>a.calls.includes("อีกหนึ่งนาที บลายด์จะขึ้นแล้ว"));
  a.w.Date.now=()=>now+605000;
  await until(()=>b.find("#pkLeft").textContent.includes("ขึ้นมือหน้า"));
  assert.match(b.find(".pkhead").textContent,/10 \/ 20/);
  a.click("[data-pkstart]");
  await until(()=>b.find(".pkhead").textContent.includes("15 / 30"));
  assert.equal(a.calls.filter(t=>t==="อีกหนึ่งนาที บลายด์จะขึ้นแล้ว").length,1);
  assert.ok(!a.calls.concat(b.calls).some(s=>!s||s.includes("เจ้าบ้าน")));
  b.click("#mpLeave");a.click("#mpLeave");
  console.log("PASS synced blind changes, turn ownership, private cards silent, flop, fold and local mute");
}

async function departingPlayers(){
  const a=await join("เจ้าห้อง");
  const code=a.find("#mpCodeTxt").textContent;
  const b=await join("เพื่อนหนึ่ง",code),c=await join("เพื่อนสอง",code);
  await until(()=>!a.find("[data-mpspy]").disabled);
  a.click("[data-mpvote]");
  await until(()=>b.find("[data-mpvoteto]")&&c.find("[data-mpvoteto]"));
  a.click("[data-mpvoteto]");b.click("[data-mpvoteto]");
  await until(()=>a.find("#mpLive")?.textContent.startsWith("2/3"));
  c.click("#mpLeave");
  await until(()=>a.find(".bars .top .bc")?.textContent==="2");
  a.click("[data-mplobby]");
  await until(()=>b.find("[data-mpsg]"));
  const d=await join("เพื่อนสาม",code);
  await until(()=>!a.find("[data-mpspy]").disabled);
  a.click("[data-mpwho]");
  await until(()=>d.find("#mpAns")&&b.find("#mpAns"));
  a.find("#mpAns").value="ยังพิมพ์อยู่";
  d.find("#mpAns").value="ออกก่อน";d.click("[data-mpans]");
  await until(()=>!a.find("[data-mpwhostart]").disabled);
  assert.equal(a.find("#mpAns").value,"ยังพิมพ์อยู่");
  d.click("#mpLeave");
  await until(()=>a.find("#mpLive")?.textContent.startsWith("0/2"));
  assert.ok(a.find("[data-mpwhostart]").disabled);
  b.click("#mpLeave");a.click("#mpLeave");
  console.log("PASS votes finish after leave, answers of departed players are excluded");
}

async function otherGameAudio(){
  const a=await join("กานต์",null,true,false,true);
  const code=a.find("#mpCodeTxt").textContent;
  const b=await join("แนน",code,true,false,true),c=await join("นัท",code,true,false,true);
  await until(()=>!a.find("[data-mpspy]").disabled);
  const heard=async (fn,re)=>{
    const n=b.calls.length;fn();
    await until(()=>b.calls.slice(n).some(k=>re.test(k)));
  };
  const lobby=async()=>{a.click("[data-mplobby]");await until(()=>b.find("[data-mpsg]"));};
  await heard(()=>a.click("[data-mpspy]"),/เก็บไว้เป็นความลับ/);
  b.click("[data-mpword]");await pause();
  assert.ok(!b.calls.some(x=>x.includes("คำของวงคือ")));
  await heard(()=>a.click("[data-mpreveal]"),/คำของวงคือ/);await lobby();
  await heard(()=>a.click("[data-mpvote]"),/ใครมีโอกาสมากที่สุด/);
  assert.equal(a.find("[data-mpvotereveal]").disabled,true,"No scores without votes");
  a.click("[data-mpvotereveal]");
  assert.ok(a.find("[data-mpvoteto]"));
  b.click("[data-mpvoteto]");
  await until(()=>!a.find("[data-mpvotereveal]").disabled);
  await heard(()=>a.click("[data-mpvotereveal]"),/ปิดโหวต/);await lobby();
  await heard(()=>a.click("[data-mpwho]"),/./);
  assert.equal(a.find("[data-mpwhostart]").disabled,true,"Can't reveal an empty answer list");
  a.click("[data-mpwhostart]");
  assert.ok(a.find("#mpAns"));
  assert.ok(a.find("[data-mplobby]"));
  a.find("#mpAns").value="ข้อความของผู้เล่น"; a.click("[data-mpans]");
  assert.equal(a.find("[data-mpwhostart]").disabled,false);
  await heard(()=>a.click("[data-mpwhostart]"),/ใครเป็นคนพิมพ์/);
  await heard(()=>a.click("[data-mpwhoreveal]"),/เฉลย/);
  await heard(()=>a.click("[data-mpwhonext]"),/หมดคำตอบ/);await lobby();
  a.click('[data-mpstory="1"]');
  await heard(()=>a.click('[data-mpact="draw"]'),/./);await lobby();
  await heard(()=>{a.click('[data-mpgo="wheel"]');a.click('[data-mpwmode="dares"]');a.click("[data-mpspin]");},/เริ่มหมุน/);
  await heard(()=>a.reveal(),/./);await lobby();
  await heard(()=>a.click("[data-mpfast]"),/เตรียมตัว/);
  assert.doesNotMatch(b.calls.join(" "),/ข้อความของผู้เล่น|กานต์|แนน|นัท/);
  c.click("#mpLeave");b.click("#mpLeave");a.click("#mpLeave");
  a.click("#mpBackMode");a.click("#modeSolo");a.click("#ttsToggle");
  const solo=async (game,steps,re)=>{
    const n=a.calls.length;
    a.click('[data-go="'+game+'"]');for(const selector of steps)a.click(selector);
    await until(()=>a.calls.slice(n).some(k=>re.test(k)));
  };
  await solo("partySetup",["#partyStart"],/./);
  await solo("storySetup",['[data-level="1"]',"#drawBtn"],/./);
  await solo("kings",["#vDraw"],/ไพ่/);
  await solo("bomb",["#bombBtn"],/หมวด/);
  await solo("hilo",[],/สูงหรือต่ำ/);
  await solo("spySetup",["#spyStart"],/ส่งมือถือ/);
  const interval=a.w.setInterval;
  a.w.setInterval=(f,ms)=>interval(f,ms===800||ms===1000?1:ms);
  await solo("guessSetup",["#guessStart","#gGo"],/หมดเวลา/);
  assert.ok(a.calls.every(Boolean));
  a.w.setInterval=interval;
  a.click(".screen.on [data-back]");
  let countdown;
  a.w.setInterval=(fn,ms)=>{
    const id=interval(fn,ms);
    if(ms===800) countdown=id;
    return id;
  };
  const cancel=a.w.clearInterval;
  a.w.clearInterval=id=>{if(id===countdown)countdown=null;cancel(id)};
  a.click("[data-go=guessSetup]");a.click("#guessStart");a.click("#gGo");
  assert.ok(countdown,"A countdown is running");
  a.click(".screen.on [data-back]");
  assert.equal(countdown,null,"Leaving before the first word cancels the countdown");
  a.click("[data-go=bomb]");a.click("#bombBtn");a.click("#bombBtn");
  a.click(".screen.on [data-back]");a.click("[data-go=bomb]");
  assert.doesNotMatch(a.find("#bombBtn").textContent,/ส่งต่อแล้ว/);
  assert.ok(!a.find("#bombCard.live"));
  console.log("PASS empty answers guarded, countdown and bomb stop on exit");
  console.log("PASS party, story, Kings, bomb, high-low, spy, guessing, online vote, anonymous answers, wheel and reaction cues");
}
async function humanOnlyAndRules(){
  const a=await join("พิม",null,true,false,true);
  const guest=await join("ยิ้ม",a.find("#mpCodeTxt").textContent,true,false,true);
  await until(()=>!a.find("[data-mpgo=wheel]").disabled);
  for(const screen of [a,guest]){
    assert.equal(screen.find("[data-bot-delta]"),null);
    assert.equal(screen.find("#menu #practiceToggle"),null);
    assert.ok(screen.find("#hilo #hlBot"));
  }
  assert.ok(a.find("[data-mpspy]").disabled);
  const lib=guest.find("#lib");
  lib.showModal=()=>{lib.open=true};
  lib.close=()=>{lib.open=false;lib.dispatchEvent(new guest.w.Event("close"))};
  guest.click("#mpBody [data-cards=vote]");
  assert.ok(lib.open&&guest.find("#libList .item"));
  assert.equal(guest.find("#libList button"),null);
  guest.click("#libClose");
  assert.ok(!lib.open&&guest.find("#mpRoom.on"));
  const dialog=guest.find("#guideBox");
  dialog.showModal=()=>{dialog.open=true};
  dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new guest.w.Event("close"))};
  guest.click("#mpBody [data-guide=spy]");
  assert.equal(guest.find("#guideBot").hidden,true);
  const step=guest.w.WL_GUIDES.spy[1];
  assert.ok(guest.find("#guideSteps").textContent.includes(step));
  guest.click('#guideSteps [data-step="1"]');
  await until(()=>guest.calls.includes(step));
  guest.click("#guideClose");
  assert.equal(guest.find("#guidePlay").getAttribute("aria-pressed"),"false");
  const third=await join("ฟ้า",a.find("#mpCodeTxt").textContent,true);
  await until(()=>!a.find("[data-mpspy]").disabled);
  a.click("[data-mpspy]");
  await until(()=>guest.find("[data-mpword]"));
  assert.equal(guest.find(".botReply"),null);
  assert.equal(guest.w.document.querySelectorAll("#mpPlayers .chip").length,3);
  a.click("[data-mpreveal]");a.click("[data-mplobby]");
  await until(()=>guest.find("[data-mpsg]"));
  third.click("#mpLeave");
  await until(()=>a.find("[data-mpspy]").disabled);
  guest.click("#mpLeave");a.click("#mpLeave");
  console.log("PASS spy needs three people, guests can read and hear individual rules without bots");
}
async function privateDesk(){
  const hub=require("../server/desk-link").deskLinks();
  let sockets=0;
  class FakeSocket {
    constructor(url){
      assert.equal(new URL(url).search,"?desk=1");
      sockets++;
      const ws=this.server=new EventEmitter();
      ws.readyState=this.readyState=1;
      ws.close=()=>this.close();
      ws.send=data=>queueMicrotask(()=>this.onmessage?.({data}));
      hub.wss.emit("connection",ws);
      queueMicrotask(()=>this.onopen?.());
    }
    send(data){queueMicrotask(()=>this.server.emit("message",data,false))}
    close(){
      if(this.readyState!==1)return;
      this.readyState=3;
      queueMicrotask(()=>{this.server.readyState=3;this.server.emit("close");this.onclose?.()});
    }
  }
  const host=await join("",null,false,false,true,FakeSocket);
  const phone=await join("",null,false,false,false,FakeSocket);
  for(const [device,name] of [[host,"จอใหญ่"],[phone,"มือถือ"]]){
    assert.equal(device.find("#entry .deskHome, #mode .deskHome"),null);
    device.find("#entryName").value=name;
    device.click("#enterGame");device.click("#modeOnline");
    assert.ok(device.find("#mpJoin.on #onlineDesk:not([hidden])"));
  }
  host.click("#mpJoin.on [data-desk-start]");
  host.click(".deskCount [data-op='3']");
  const setName=(i,n)=>{
    const input=host.find("#seatName"+i);input.value=n;
    input.dispatchEvent(new host.w.Event("input"));
  };
  ["บี","ต้น","บี"].forEach((name,i)=>setName(i,name));
  host.click(".deskNext");assert.match(host.find("#lmError").textContent,/ซ้ำ/);
  setName(2,"ออม");host.click(".deskNext");
  assert.equal(host.w.MeowTable.read("table"),null);
  host.click(".deskNext");
  assert.equal(sockets,0);
  assert.equal(host.w.MeowTable.read("table"),null);
  host.click("#lmStart");
  await until(()=>host.find(".liveBoard"));
  assert.equal(sockets,0,"No relay until the user requests a remote");
  host.click("[data-live=pair]");
  await until(()=>host.find("#deskPair .pin"));
  phone.click("#mpJoin.on [data-desk-join]");
  phone.find("#padCode").value=host.find("#deskPair .pin").textContent;
  phone.click("#padJoin button");
  await until(()=>host.find("[data-live=allow]")&&phone.find("#padWrap .pin"));
  assert.equal(host.find("#deskPair .pin").textContent,phone.find("#padWrap .pin").textContent);
  host.click("[data-live=allow]");
  await until(()=>phone.find("[data-live=board]"));
  phone.click("[data-live=board]");
  for(const card of ["As","Ks","Qs"])phone.click('[data-lcvalue="'+card+'"]');
  phone.click("#lcPublish");
  await until(()=>host.find("[data-live=board]").textContent==="เปิดเทิร์น");
  await until(()=>phone.find("[data-live=board]")?.textContent==="เปิดเทิร์น");
  phone.click("[data-live=board]");
  host.click("[data-live=pause]");
  await until(()=>!phone.find("#pkPanel").open);
  phone.click("[data-live=leave]");
  await until(()=>hub.count()===0);
  assert.ok(host.find(".liveBoard"));
  host.click("#mpLeave");host.click("[data-live=end]");host.click("[data-live=end]");
  assert.ok(host.find("#mpJoin.on"));
  assert.ok(phone.find("#mpJoin.on"));
  assert.equal(host.w.MeowTable.read("table"),null);
  console.log("PASS Online menu, standalone tablet, approved card remote, stale edit, disconnect and end");
  host.calls.length=0;
  host.click("#mpJoin.on [data-desk-start]");host.click("[data-live=friends]");
  host.click(".deskNext");host.click(".deskNext");
  host.click("[data-live=hearNames]");
  await until(()=>host.calls.length>=5);
  assert.deepEqual(host.calls,["ริก","นิว","ฟิมล์","กวาง","โต๊ง"]);
  host.click("[data-live=preparePhone]");
  await until(()=>host.find("#deskPair .pin"));
  phone.click("#mpJoin.on [data-desk-join]");
  phone.find("#padCode").value=host.find("#deskPair .pin").textContent;
  phone.click("#padJoin button");
  await until(()=>host.find("[data-live=staff]"));
  host.click("[data-live=staff]");await until(()=>phone.find("[data-live=startDesk]"));
  assert.equal(host.w.MeowTable.read("table"),null);
  phone.click("[data-live=startDesk]");await until(()=>phone.find(".floorCtl"));
  assert.deepEqual(Array.from(host.w.MeowTable.read("table").p.names),["ริก","นิว","ฟิมล์","กวาง","โต๊ง"]);
  phone.click("[data-live=leave]");await until(()=>hub.count()===0);
  host.click("#mpLeave");host.click("[data-live=end]");host.click("[data-live=end]");
  console.log("PASS five recorded names, pre-game pairing and phone start after approval");
}

async function thaiFlow(){
  const a=await join("แป้ง",null,true),code=a.find("#mpCodeTxt").textContent;
  const b=await join("มีน",code,false),c=await join("แบงค์",code,true);
  await until(()=>!a.find("[data-mpspy]").disabled);
  a.click('[data-mpstory="1"]');a.click('[data-mpact="draw"]');a.click('[data-mpact="tell"]');
  await until(()=>b.find('[data-mpact="draw"]'));
  b.click('[data-mpact="draw"]');
  await until(()=>b.find('[data-mpact="drink"]'));
  assert.doesNotMatch(b.find("#mpBody .how").textContent,/ดื่ม/);
  a.click("[data-mplobby]");await until(()=>c.find("[data-mpsg]"));
  a.click("[data-mpspy]");await until(()=>b.find("[data-mpword]"));
  b.click("[data-mpword]");
  Object.defineProperty(b.w.document,"hidden",{configurable:true,value:true});
  b.w.document.dispatchEvent(new b.w.Event("visibilitychange"));
  assert.ok(b.find("[data-mpword].hid"));
  c.click("#mpLeave");
  await until(()=>a.find("#mpBody").textContent.includes("แจกคำใหม่"));
  assert.ok(a.find("[data-mpspy]").disabled);
  await until(()=>!b.find("[data-mpword]"));
  a.click("[data-mplobby]");await until(()=>b.find("[data-mpsg]"));
  a.click("[data-mpfast]");await until(()=>b.find("[data-mptap]"));
  a.click("[data-mptap]");b.click("[data-mptap]");
  await until(()=>a.find(".bars"));
  assert.match(a.find("#mpBody").textContent,/ไม่มีใครกดทัน/);
  b.click("#mpLeave");await until(()=>a.find("[data-mpfast]").disabled);
  a.click("#mpLeave");a.click("#mpBackMode");a.click("#modeSolo");
  a.click("[data-go=partySetup]");
  const pack=a.find("#packs [aria-pressed=true]");
  assert.ok(pack);pack.click();
  assert.ok(a.find("#partyStart").disabled);
  assert.match(a.find("#partyHint").textContent,/เลือก/);
  a.click("#packs button");assert.ok(!a.find("#partyStart").disabled);
  a.click(".screen.on [data-back]");a.click("[data-go=storySetup]");
  assert.doesNotMatch(a.find("#storySetup").textContent,/ดื่ม|เรื่องเมา/);
  const lib=a.find("#lib");
  lib.showModal=()=>{lib.open=true};
  lib.close=()=>{lib.open=false;lib.dispatchEvent(new a.w.Event("close"))};
  a.click("#storySetup [data-cards=story]");
  assert.ok(lib.open&&a.find("#libList .item"));
  assert.doesNotMatch(a.find("#libTitle").textContent+a.find("#addType").textContent,/ดื่ม/);
  for(const t of Object.keys(a.w.ALC))assert.ok(!a.find("#libList").textContent.includes(t),t);
  a.click("#libClose");
  a.click('[data-level="2"]');a.click("#drawBtn");
  a.click("#drinkBtn");a.click("#drinkBtn");
  assert.match(a.find("#storyCount").textContent,/เล่นไปแล้ว 1 ตา/);
  a.click(".screen.on [data-back]");a.click("[data-go=kings]");
  for(let i=0;i<52;i++)a.click("#vDraw");
  assert.equal(a.find("#kCount").textContent,"4/4");
  assert.match(a.find("#vdeckCount").textContent,/หมด/);
  a.click("#ranks button:last-child");
  assert.equal(a.find("#kCount").textContent,"1/4","Real kings are separate from virtual kings");
  a.click("#vDraw");
  assert.match(a.find("#kCount").textContent,/^[01]\/4$/);
  a.click("#ranks button:last-child");
  assert.equal(a.find("#kCount").textContent,"2/4");
  a.click(".screen.on [data-back]");a.click("[data-go=wheel]");a.click('[data-wmode="dares"]');
  assert.match(a.find("#wReset").textContent,/คำท้า/);
  a.click(".screen.on [data-back]");a.click("[data-go=bomb]");
  const now=a.w.Date.now;
  a.click("#bombBtn");a.w.Date.now=()=>now()+50000;a.click("#bombBtn");a.w.Date.now=now;
  assert.match(a.find("#bombLead").textContent,/0 ครั้ง/);
  assert.ok(a.find("#bombCard.boom"));
  a.click(".screen.on [data-back]");a.click("[data-go=guessSetup]");
  const interval=a.w.setInterval;a.w.setInterval=(fn,ms)=>interval(fn,ms===800?1:ms);
  a.click("#guessStart");a.click("#gGo");await until(()=>!a.find("#gBtns").hidden);
  let correct=0;
  while(correct<500&&!a.find("#gBtns").hidden){a.click("#gOk");correct++}
  assert.equal(a.find("#gTime").textContent,"ครบทุกคำแล้ว");
  assert.equal(a.find("#gScore").textContent,"ถูก "+correct+" คำ");
  a.w.setInterval=interval;
  a.click(".screen.on [data-back]");
  // No swaps during shuffle, so the first card is an ace and higher must lose.
  const random=a.w.Math.random;
  a.w.Math.random=()=>0.999999;
  a.click("[data-go=hilo]");a.w.Math.random=random;
  a.click("#hlHi");await until(()=>a.find("#hlMsg.bad"));
  assert.ok(a.find("#hlMsg.bad"));assert.doesNotMatch(a.find("#hlMsg").textContent,/ดื่ม|อึก/);
  console.log("PASS Thai hints, mixed device modes, concealed words, departures, false starts, empty packs and fresh decks");
}

async function lifeGame(){
  const a=await join("ริก",null,false,false,true);
  assert.ok(a.find("[data-mpgo=life]").disabled);
  const code=a.find("#mpCodeTxt").textContent;
  const b=await join("นิว",code,false,false,true), c=await join("กวาง",code);
  await until(()=>!a.find("[data-mpgo=life]").disabled);
  b.click("[data-mpsg=life]");
  await until(()=>a.find(".box [data-mpgo=life]"));
  a.click(".box [data-mpgo=life]");
  await until(()=>b.find(".lifeTitle"));
  assert.equal(b.find("[data-life=deck]"),null);
  a.click("[data-life=deck]");
  await until(()=>b.find("[data-life=pick]")&&c.find("[data-life=pick]"));
  const prompt=a.find(".lifeSky h2").textContent;
  await until(()=>a.calls.includes(prompt));
  assert.ok(!b.calls.includes(prompt));
  b.click("[data-life=listen]");await until(()=>b.calls.includes(prompt));
  b.click("[data-life=pick]");await until(()=>b.find(".lifeWaiting"));
  c.click("[data-life=pass]");await until(()=>a.find("[data-life-progress]").textContent.includes("2 จาก 3"));
  assert.equal(a.find(".lifeReveal"),null);
  b.click("#mpLeave");
  await until(()=>a.find("[data-life-progress]").textContent.includes("1 จาก 2"));
  a.click("[data-life=pick]");
  await until(()=>c.find(".lifeReveal"));
  assert.equal(c.find(".lifeReveal span").textContent,"ริก");
  await until(()=>a.calls.includes(a.find(".lifeSky h2").textContent));
  a.click("[data-life=next]");
  await until(()=>c.find("[data-life=pick]"));
  a.click("[data-life=pick]");a.click("[data-life=early]");
  await until(()=>c.find(".lifeReveal"));
  a.click("[data-mplobby]");await until(()=>c.find("[data-mpsg=life]"));
  assert.equal(a.find(".box [data-mpgo=life]"),null);
  c.click("#mpLeave");a.click("#mpLeave");
  console.log("PASS life game: suggestions, private picks, host narration, guest replay, departures and early reveal");
}

async function soloCup(){
  const before=peers.size;
  const {w,find,click,calls}=await join("แมว",null,false,false,true,class{});
  w.WLPhone.randomInt=require("node:crypto").randomInt;
  w.eval(read("server/poker.js"));w.eval(read("poker-cup.js"));
  find("#entryName").value="แมว";click("#enterGame");click("#modeCup");
  click('[data-cup-size="4"]');click("#cupGo");
  await until(()=>find(".pkfelt.seats4")&&calls.includes(w.PK_MIC.extra));
  assert.equal(find(".pkspot.s0 b").textContent,"คุณ");
  assert.equal(w.document.querySelectorAll(".pkhand .back").length,2);
  assert.equal(find("#aroundRow").hidden,true);
  click("#cupCount");assert.equal(w.document.querySelectorAll(".cupRead meter").length,3);
  click("#pkDismiss");await pause();click("#mpLeave");assert.ok(find("#mode.on"));
  click("#modeCup");click("#cupResume");
  await until(()=>find(".pkfelt.seats4"));click("#mpLeave");
  assert.equal(peers.size,before);
  console.log("PASS solo cup: local dealer, Thai opening cue, hidden cards, reads, pause and resume without a peer");
}

async function run() {
  await soloCup();
  await lifeGame();
  await thaiFlow();
  await privateDesk();
  const version=require("node:crypto").createHash("sha256").update(read("data.js").replace(/\r\n/g,"\n")).digest("hex").slice(0,12);
  assert.ok(html.includes('src="data.js?v='+version+'"'), "Update the data.js cache version to "+version);
  await staleLobby();
  await pokerAudio();
  await nonInterruptingMoves();
  await aroundTableAudio();
  await departingPlayers();
  await otherGameAudio();
  await humanOnlyAndRules();
  const host=await join("มะลิ", null, true);
  const code=host.find("#mpCodeTxt").textContent;
  const start='[data-mpgo="wheel"]', suggest='[data-mpsg="wheel"]', spin="[data-mpspin]";
  assert.equal(host.find(start)?.disabled, true, "Need two players");
  const guest=await join("<b>บี</b>", code);
  await until(() => !host.find(start).disabled);
  const covers=p=>Array.from(p.w.document.querySelectorAll("#mpBody .gameCover:not([hidden])"));
  const images=p=>covers(p).map(b=>b.querySelector("img").getAttribute("src"));
  assert.equal(covers(host).length,8,"PeerJS has the classic games and poker only");
  assert.deepEqual(images(guest),images(host));
  assert.doesNotMatch(host.find(".ngChooser").textContent,/ดื่ม/);
  const solo=[...host.w.document.querySelectorAll("#menu .gameCover img")].map(img=>img.getAttribute("src"));
  assert.equal(solo.length,9);
  const art=new Set(solo.concat(images(host),require("../data").WL_NIGHT.map(g=>"covers/"+g.id+".webp")));
  assert.equal(art.size,24);
  for(const file of art)assert.equal(fs.readFileSync(path.join(root,file)).toString("ascii",8,12),"WEBP",file);
  host.click('.shelfTabs [data-shelf="classic"]');
  assert.equal(covers(host).length,7);
  host.click('.gameCover[data-shelf="story"]');
  assert.equal(host.find('[data-setup="story"]').hidden,false);
  host.click('.shelfTabs [data-shelf="poker"]');
  assert.equal(host.find('[data-setup="poker"]').hidden,false);
  // PeerJS has no public directory or server-side lobby.
  assert.ok(host.find("#pkOpenLobby").hidden&&guest.find("#pkOpenLobby").hidden);
  assert.equal(host.find("[data-pkwait]"),null);
  host.click('.shelfTabs [data-shelf="all"]');
  assert.equal(host.find(".coverGrid").hidden,false);
  assert.equal(covers(host).length,8);
  console.log("PASS 24 covers, sober labels, both roles and setup navigation");
  guest.click(suggest);
  await until(() => host.find(start).textContent==="เล่นเลย");
  host.click(start);
  await until(() => guest.find("#mpWheel"));
  assert.equal(guest.find(spin), null);
  assert.equal(guest.find("[data-mplobby]"), null);
  host.w.Math.random = () => 0.99;
  host.click(spin);
  assert.equal(host.find(spin).disabled, true);
  assert.equal(host.find('[data-mpwmode="dares"]').disabled, true);
  await until(() => guest.find("#mpWheelResult")?.textContent.includes("กำลังหมุน"));
  host.reveal();
  await until(() => guest.result()==="<b>บี</b>");
  assert.equal(host.result(), guest.result());
  assert.equal(guest.find("#mpWheelResult b"), null);
  host.click(spin);
  if (host.find(spin).disabled) host.reveal();
  await until(() => guest.result()==="มะลิ");
  assert.equal(host.result(), guest.result());
  host.click(spin);
  host.reveal();
  await until(() => guest.result()==="<b>บี</b>");
  host.click('[data-mpwmode="dares"]');
  host.w.Math.random = () => 0;
  host.click(spin);
  host.reveal();
  await until(() => guest.result()==="รอดตัวไป ไม่ต้องทำอะไร");
  assert.equal(host.result(), guest.result());
  assert.doesNotMatch(guest.find("#mpBody").textContent, /ดื่ม/);
  host.click('[data-mpwmode="names"]');
  assert.equal(host.find("#mpWheel .whub").textContent, "1", "Keep the drawn list across dares");
  host.click(spin);
  await until(() => guest.result()==="มะลิ");
  host.click(spin);
  const late=await join("คนใหม่", code);
  assert.match(late.find("#mpWheelResult").textContent,/กำลังหมุน/);
  assert.equal(late.find("#mpWheel .whub").textContent,"2");
  host.reveal();
  await until(() => late.result()==="มะลิ");
  assert.equal(host.result(), late.result());
  host.w.Math.random=()=>0.99;
  host.click(spin);
  host.reveal();
  await until(() => guest.result()==="คนใหม่");
  late.click("#mpLeave");
  await until(() => host.w.document.querySelectorAll("#mpPlayers .chip").length===2);
  host.click("[data-mplobby]");
  await until(() => guest.find(suggest));
  assert.equal(host.w.document.querySelectorAll(start).length, 1, "Cleared suggestions");
  host.click(start);
  host.click(spin);
  host.click("[data-mplobby]");
  host.reveal();
  await until(() => guest.find(suggest));
  assert.equal(host.find("#mpWheel"), null);
  guest.click("#mpLeave");
  await until(() => host.find(start).disabled);
  assert.deepEqual(errors, []);
  console.log("PASS PeerJS room, suggestions, host controls, no repeats, sober dares, cancellation and leave");
}
run().catch(e => {console.error(e); process.exitCode=1;}).finally(() => phones.forEach(w => w.close()));
