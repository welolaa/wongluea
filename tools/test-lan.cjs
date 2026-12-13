"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),{on,once}=require("node:events");
const {direct}=require("../server/lan");
const WS=require("node:module").createRequire(require.resolve("../server/package.json"))("ws");

test("direct LAN requires a private local address, host, origin and matching adapter subnet",()=>{
  const adapters=[{address:"192.168.10.2",netmask:"255.255.254.0"}];
  const req={socket:{remoteAddress:"192.168.11.7",localAddress:"192.168.10.2",localPort:8790},headers:{host:"192.168.10.2:8790",origin:"http://192.168.10.2:8790"}};
  assert.equal(direct(req,true,adapters),true);
  assert.equal(direct(req,false,adapters),false);
  for(const remoteAddress of ["192.168.12.1","127.0.0.1","203.0.113.1"])
    assert.equal(direct({...req,socket:{...req.socket,remoteAddress}},true,adapters),false);
  for(const overrides of [{host:"example.test"},{origin:"https://example.test"},{"cf-connecting-ip":"192.168.11.7"},{"x-forwarded-for":"192.168.11.7"}])
    assert.equal(direct({...req,headers:{...req.headers,...overrides}},true,adapters),false);
});

test("LAN and online have separate lists, codes, names, PINs and invitations",{timeout:10000},async t=>{
  const server=require("../server/server"), sockets=[];
  t.after(async()=>{for(const s of sockets)s.terminate();await new Promise(r=>server.close(r))});
  server.listen(0,"127.0.0.1");await once(server,"listening");
  const url="http://127.0.0.1:"+server.address().port;
  const json=async p=>(await fetch(url+p)).json();
  assert.equal((await json("/server.json")).lan,true);
  assert.equal((await fetch(url+"/rooms.json?lan=1",{headers:{"X-Forwarded-For":"127.0.0.1"}})).status,403);
  async function phone(local){
    const s=new WS(url.replace("http:","ws:")+"/ws"+(local?"?lan=1":""),{origin:url});
    sockets.push(s);const events=on(s,"message");await once(s,"open");
    return async msg=>{s.send(JSON.stringify(msg));return JSON.parse((await events.next()).value[0])};
  }
  const a=await phone(true), b=await phone(false), c=await phone(true);
  const create={t:"join",code:"0357",host:true,name:"แมว",pin:"1234"};
  const first=await a(create);assert.equal(first.t,"joined");
  assert.deepEqual((await json("/rooms.json")).rooms,[]);
  assert.equal((await json("/rooms.json?lan=1")).rooms[0].locked,true);
  assert.equal((await b({...create,host:false,name:"ปู"})).code,"no_room");
  assert.equal((await b({...create,pin:""})).t,"joined");
  assert.equal((await c({...create,host:false,name:"ปู",pin:""})).code,"pin_required");
  assert.equal((await c({...create,host:false})).code,"name_taken");
  assert.equal((await c({...create,host:false,name:"ปู"})).t,"joined");
  assert.equal((await json("/rooms.json?lan=1")).rooms[0].count,2);
  assert.equal((await json("/rooms.json")).rooms[0].count,1);
  const bad=new WS(url.replace("http:","ws:")+"/ws?lan=1",{origin:"https://example.test"});
  sockets.push(bad);await once(bad,"error");
});
