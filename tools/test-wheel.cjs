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

async function join(name, code, sober=false, staleData=false) {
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
  w.localStorage.setItem("wongluea-sober", JSON.stringify(sober));
  const append = w.document.head.appendChild.bind(w.document.head);
  w.document.head.appendChild = el => {
    if (el.src?.endsWith("/net.js")) w.eval(read("net.js"));
    if (el.src?.includes("/data.js?")) w.eval(read("data.js"));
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
  for (const script of scripts) {
    w.eval(script);
    if (staleData && script===scripts[0]) {
      w.pkChipText=w.pkStartMix=w.pkNewHand=undefined;
    }
  }
  if (!code) click("#modeOnline");
  find("#mpName").value = name;
  click(code ? "#mpJoinBtn" : "#mpCreate");
  await until(() => find("#mpRoom.on") && find(code ? "[data-mpsg], #mpWheel" : "[data-mpstory]"));
  return { w, find, click, result, reveal:() => { assert.ok(finish); finish(); finish=null; } };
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

async function run() {
  const version=require("node:crypto").createHash("sha256").update(read("data.js").replace(/\r\n/g,"\n")).digest("hex").slice(0,12);
  assert.ok(html.includes('src="data.js?v='+version+'"'), "Update the data.js cache version to "+version);
  await staleLobby();
  const host=await join("มะลิ", null, true);
  const code=host.find("#mpCodeTxt").textContent;
  const start='[data-mpgo="wheel"]', suggest='[data-mpsg="wheel"]', spin="[data-mpspin]";
  assert.equal(host.find(start)?.disabled, true, "Need two players");
  const guest=await join("<b>บี</b>", code);
  await until(() => !host.find(start).disabled);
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
