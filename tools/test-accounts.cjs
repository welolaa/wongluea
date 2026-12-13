// Offline Google Sign-In contract tests. A local ephemeral signing key and a mock JWK response
// exercise the same verifier as production. No Google credentials or network access are needed.
"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const {once,on}=require("node:events"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {generateKeyPairSync,sign}=require("node:crypto");
const WS=require("node:module").createRequire(require.resolve("../server/package.json"))("ws");
const {accounts}=require("../server/accounts");
const origin="https://example.test",clientId="test-web.apps.googleusercontent.com";
const site=path.resolve(__dirname,"..");
test("profiles are opt-in and must stay outside the website",()=>{
  assert.equal(accounts({}),null);
  assert.throws(()=>accounts({clientId,origin,site,directory:site}),/outside/);
  assert.throws(()=>accounts({clientId,origin,site,directory:path.join(site,"server")}),/outside/);
});
test("private login, room nickname sync, restart, sign-out and profile removal", {timeout:20000},async t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),"wl-account-"));
  const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
  const http=global.fetch,sockets=[];
  const jwk={...publicKey.export({format:"jwk"}),kid:"test",alg:"RS256",use:"sig"};
  global.fetch=async url=>{
    assert.equal(String(url),"https://www.googleapis.com/oauth2/v3/certs");
    return Response.json({keys:[jwk]});
  };
  process.env.WL_GOOGLE_CLIENT_ID=clientId;
  process.env.WL_ORIGIN=origin;
  process.env.STATE_DIRECTORY=directory;
  const server=require("../server/server");
  t.after(async()=>{
    global.fetch=http;
    for(const s of sockets)s.terminate();
    await new Promise(r=>server.close(r));
    for(const f of ["profiles.json","profiles.json.new"])if(fs.existsSync(path.join(directory,f)))fs.unlinkSync(path.join(directory,f));
    fs.rmdirSync(directory);
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const base="http://127.0.0.1:"+server.address().port;
  function token(nonce,claims={}){
    const encode=obj=>Buffer.from(JSON.stringify(obj)).toString("base64url");
    const now=Math.floor(Date.now()/1000);
    const data=encode({alg:"RS256",kid:"test"})+"."+encode({
      iss:"https://accounts.google.com",sub:"sample-subject",iat:now,exp:now+120,aud:clientId,nonce,
      email:"private@example.test",name:"Private name",...claims
    });
    return data+"."+sign("sha256",Buffer.from(data),privateKey).toString("base64url");
  }
  async function post(action,cookie="",credential="",from=origin,version=""){
    const r=await http(base+"/auth/"+action,{method:"POST",headers:{"Content-Type":"application/json",origin:from,cookie,"x-profile-version":version},body:JSON.stringify({credential})});
    const cookies=r.headers.getSetCookie();
    return {status:r.status,cookie:cookies[0]?.split(";")[0],cookies,data:await r.json()};
  }
  async function login(claims={},status=200){
    const c=await post("start");
    assert.equal(c.status,200);
    const answer=token(c.data.nonce,claims);
    const r=await post("google",c.cookie,answer);
    assert.equal(r.status,status);
    assert.equal((await post("google",c.cookie,answer)).status,401);
    if(status===200)assert.match(r.cookies[0],/__Host-wl-session=.+; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000/);
    return r.cookie;
  }
  assert.equal((await post("start","","","https://other.test")).status,403);
  for(const claims of [{nonce:"mismatch"},{exp:1},{aud:"other"},{iss:"other"},{sub:""},{azp:"not-us"}])await login(claims,401);
  const challenge=await post("start");
  assert.equal((await post("google",challenge.cookie,token(challenge.data.nonce).slice(0,-6)+"broken")).status,401);
  async function open(cookie=""){
    const ws=new WS(base.replace("http:","ws:")+"/ws",{headers:{origin,cookie}});
    sockets.push(ws);
    const messages=on(ws,"message");
    await once(ws,"open");
    const send=v=>ws.send(JSON.stringify(v));
    const next=async type=>{
      for(;;){
        const m=JSON.parse((await messages.next()).value[0]);
        if(m.t===type)return m;
      }
    };
    send({t:"watch"});
    return {ws,send,next,me:await next("profile")};
  }
  const first=await login(),a=await open(first);
  assert.equal(a.me.signedIn,true);assert.equal(a.me.name,"");
  assert.deepEqual((await post("profile",first)).data,a.me);
  assert.equal((await post("profile")).data.signedIn,false);
  const saveName=(cookie,version,name,avatar)=>http(base+"/auth/name",{method:"POST",headers:{"Content-Type":"application/json",origin,cookie,"x-profile-version":version},body:JSON.stringify({name,avatar})});
  assert.equal((await saveName(first,"stale","ริก")).status,409);
  assert.equal((await saveName(first,a.me.version,"  ")).status,409);
  assert.equal((await (await saveName(first,a.me.version," แมวส้ม ")).json()).name,"แมวส้ม");
  assert.equal((await post("profile",first)).data.avatar,null);
  for(const invalid of [0,21,2.5,"3",null,{}]){
    assert.equal((await saveName(first,a.me.version,"ต้องไม่บันทึก",invalid)).status,400);
  }
  assert.equal((await post("profile",first)).data.name,"แมวส้ม");
  assert.equal((await (await saveName(first,a.me.version,"แมวส้ม",20)).json()).avatar,20);
  a.send({t:"rename",name:"ริก"});
  assert.equal((await a.next("named")).name,"ริก");
  const second=await login(),b=await open(second);
  assert.equal(b.me.avatar,20);
  assert.equal(b.me.name,"ริก");assert.equal((await b.next("named")).name,"ริก");
  b.send({t:"rename",name:"guest-old",auto:true});
  b.send({t:"join",code:"0123",host:true,name:"ริก",avatar:3});
  assert.equal((await b.next("joined")).name,"ริก");
  const guest=await open();
  assert.equal(guest.me.signedIn,false);
  guest.send({t:"rename",name:"ริก"});
  assert.equal((await guest.next("named")).code,"name_taken");
  guest.send({t:"rename",name:"มะนาว"});
  assert.equal((await guest.next("named")).name,"มะนาว");
  assert.equal((await saveName(first,a.me.version,"มะนาว")).status,409);
  b.send({t:"rename",name:"หัวหน้า"});
  assert.equal((await b.next("named")).name,"หัวหน้า");
  const reload=()=>accounts({clientId,origin,directory,site});
  const key=reload().sessionKey({headers:{cookie:first}});
  assert.equal(reload().profile(key).name,"หัวหน้า");
  assert.equal(reload().profile(key).avatar,20);
  const stored=fs.readFileSync(path.join(directory,"profiles.json"),"utf8");
  assert.doesNotMatch(stored,/sample-subject|private@example|Private name/);
  assert.ok(!stored.includes(first.split("=")[1]));
  const rooms=await (await http(base+"/rooms.json")).text();
  assert.match(rooms,/หัวหน้า/);
  assert.equal(JSON.parse(rooms).rooms[0].avatar,20);
  assert.doesNotMatch(rooms,/signedIn|clientId|google|session|email/i);
  assert.equal((await post("forget",first,"",origin,b.me.version)).status,409);
  assert.equal((await post("logout",first,"",origin,a.me.version)).status,200);
  assert.ok(!(await open(first)).me.signedIn);
  assert.equal((await open(second)).me.name,"หัวหน้า");
  const third=await login();
  assert.equal((await post("forget",second,"",origin,b.me.version)).status,200);
  assert.ok(!(await open(third)).me.signedIn);
  const fresh=await open(await login());
  assert.equal(fresh.me.name,"");assert.equal(fresh.me.avatar,null);
});
