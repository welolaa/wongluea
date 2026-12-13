"use strict";
// Google sign-in is opt-in on the room server. The static/PeerJS version remains guest-only.
const fs = require("node:fs"), path = require("node:path");
const {createHash, randomBytes} = require("node:crypto");
const hash = s => createHash("sha256").update(s).digest("hex");
const random = () => randomBytes(32).toString("base64url");
const lifetime = 30 * 24 * 60 * 60;
const sessionCookie = "__Host-wl-session", challengeCookie = "__Host-wl-signin";
function cookie(name, value, seconds) {
  return name + "=" + value + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + seconds;
}
function readCookie(req,name) {
  const item = (req.headers.cookie||"").split(";").map(s=>s.trim()).find(s=>s.startsWith(name+"="));
  return item ? item.slice(name.length+1) : "";
}
async function googleVerifier(clientId) {
  const {createRemoteJWKSet, jwtVerify} = await import("jose");
  const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"),{timeoutDuration:5000});
  return async (token,nonce) => {
    const {payload} = await jwtVerify(token, keys, {
      issuer:["https://accounts.google.com","accounts.google.com"], algorithms:["RS256"],
      audience:clientId, requiredClaims:["sub","exp","iat","nonce"], maxTokenAge:"10 minutes", clockTolerance:5
    });
    if(payload.aud!==clientId || (payload.azp && payload.azp!==clientId) || payload.nonce!==nonce ||
       typeof payload.sub!=="string" || !payload.sub || payload.sub.length>255) throw Error("Wrong Google identity");
    // Never persist the credential, Google profile, email, or raw subject.
    return hash("google:"+payload.sub);
  };
}

function accounts({clientId,origin,directory,site}){
  if(!clientId)return null;
  if(!/^[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(clientId)||!directory||
     new URL(origin).origin!==origin||!origin.startsWith("https://"))throw Error("Check Google web client and private state directory");
  const dir=fs.realpathSync(directory);
  const relative=path.relative(fs.realpathSync(site),dir);
  if(!relative||(!path.isAbsolute(relative)&&relative!==".."&&!relative.startsWith(".."+path.sep)))throw Error("Profiles must be outside the public site");
  const file=path.join(dir,"profiles.json");
  let db=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,"utf8")):{profiles:{},sessions:{}};
  const challenges=new Map();
  let verifier;
  function commit(next){
    for(const [id,session] of Object.entries(next.sessions))if(session.until<=Date.now())delete next.sessions[id];
    fs.writeFileSync(file+".new",JSON.stringify(next),{mode:0o600});
    fs.renameSync(file+".new",file);
    db=next;
  }
  function account(key){
    const s=db.sessions[key];
    return s&&s.until>Date.now()?s.user:null;
  }
  function sessionKey(req){return hash(readCookie(req,sessionCookie))}
  // Keep the original nickname records readable by older versions. A rename alone keeps the cat.
  function updateName(key,name,avatar){
    const user=account(key);
    if(user && (db.profiles[user]!==name || (avatar!==undefined && db.avatars?.[user]!==avatar))){
      const next=structuredClone(db);
      next.profiles[user]=name;
      if(avatar!==undefined)(next.avatars??={})[user]=avatar;
      commit(next);
    }
  }
  function profile(key){
    const user=account(key);
    return {t:"profile",signedIn:!!user, avatar:user?db.avatars?.[user]||null:null, name:user?db.profiles[user]||"":"", clientId:user?"":clientId,
      // Prevent an old tab from signing out or deleting a different account on a shared phone.
      version:user?hash("profile:"+key):""};
  }
  async function handle(req,res,p,availableName){
    const reply=(status,data,cookies=[])=>{
      res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Set-Cookie":cookies});
      res.end(JSON.stringify(data));
    };
    if(req.method!=="POST"||req.headers.origin!==origin||req.headers["content-type"]!=="application/json")return reply(403,{error:"origin"});
    const session=sessionKey(req);
    try{
      if(p==="/auth/profile")return reply(200,profile(session));
      if(p==="/auth/name"){
        if(!account(session)||req.headers["x-profile-version"]!==hash("profile:"+session))return reply(409,{error:"changed"});
        let raw="";
        for await(const part of req.setEncoding("utf8")){
          raw+=part;
          if(raw.length>512)return reply(413,{error:"size"});
        }
        let input;
        try{input=JSON.parse(raw)}catch{return reply(400,{error:"name"})}
        const avatar=input?.avatar;
        if(avatar!==undefined&&(!Number.isInteger(avatar)||avatar<1||avatar>20))return reply(400,{error:"avatar"});
        if(!account(session))return reply(409,{error:"changed"});
        const name=availableName(session,input?.name);
        if(!name)return reply(409,{error:"name"});
        updateName(session,name,avatar);
        return reply(200,profile(session));
      }
      if(p==="/auth/start"){
        for(const [k,ch] of challenges)if(ch.until<Date.now())challenges.delete(k);
        if(challenges.size>=1024)return reply(429,{error:"busy"});
        const key=random(),nonce=random();
        challenges.set(key,{nonce,until:Date.now()+600000});
        return reply(200,{nonce},[cookie(challengeCookie,key,600)]);
      }
      if(p==="/auth/logout"||p==="/auth/forget"){
        if(req.headers["x-profile-version"]!==hash("profile:"+session))return reply(409,{error:"changed"});
        const next=structuredClone(db),user=account(session);
        if(user){
          if(p==="/auth/forget"){
            delete next.profiles[user];
            if(next.avatars)delete next.avatars[user];
            for(const [id,s] of Object.entries(next.sessions))if(s.user===user)delete next.sessions[id];
          }else delete next.sessions[session];
          commit(next);
        }
        challenges.delete(readCookie(req,challengeCookie));
        return reply(200,{ok:true},[cookie(sessionCookie,"",0),cookie(challengeCookie,"",0)]);
      }
      if(p!=="/auth/google")return reply(404,{error:"unknown"});
      const challengeId=readCookie(req,challengeCookie),challenge=challenges.get(challengeId);
      challenges.delete(challengeId);
      if(!challenge||challenge.until<=Date.now())return reply(401,{error:"expired"});
      let body="";
      req.setEncoding("utf8");
      for await (const part of req){
        body+=part;
        if(body.length>16384)return reply(413,{error:"size"});
      }
      let user;
      try{
        const {credential}=JSON.parse(body);
        if(typeof credential!=="string")throw Error("Missing token");
        verifier??=googleVerifier(clientId);
        user=await (await verifier)(credential,challenge.nonce);
      }catch{return reply(401,{error:"invalid"})}
      const next=structuredClone(db),token=random();
      delete next.sessions[session];
      next.sessions[hash(token)]={user,until:Date.now()+lifetime*1000};
      commit(next);
      return reply(200,{ok:true},[cookie(sessionCookie,token,lifetime),cookie(challengeCookie,"",0)]);
    }catch{
      if(!res.headersSent)reply(503,{error:"storage"});
    }
  }
  return {handle,account,profile,updateName,sessionKey,origin};
}
module.exports={accounts};
