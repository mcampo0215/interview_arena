// Real isolated browser contexts against the local app; creates and deletes only named QA accounts.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomBytes,randomUUID } from "node:crypto";
const nonce = randomBytes(4).toString("hex");
const handles = Array.from({length:9},(_,i)=>"qa_p6_"+i+"_"+nonce);
const tournamentId=randomUUID(),tournamentName="Phase 6 QA "+nonce;
const password = randomBytes(24).toString("hex");
const profile = path.resolve(".judge", "edge-" + nonce);
mkdirSync(profile, { recursive: true });
const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ["--headless=new","--no-first-run","--no-default-browser-check","--disable-background-networking",
   "--remote-debugging-port=0","--remote-debugging-address=127.0.0.1","--user-data-dir=" + profile,"about:blank"],
  { windowsHide: true, stdio: "ignore" });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let socket;
let sequence = 0;
const calls = new Map();
let exceptions = 0;
const report = { contexts: 9, widths: [360,390,768,1024,1440], themes: ["light","dark"], checks: [] };
function call(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { calls.delete(id); reject(new Error("Browser command timed out: " + method)); }, 30_000);
    calls.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
}
async function evaluate(session, expression) {
  const reply = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, session);
  if (reply.exceptionDetails) throw new Error("Browser evaluation failed (details withheld).");
  return reply.result.value;
}
async function until(session, expression, description, attempts = 100) {
  for (let i=0;i<attempts;i++) {
    if (await evaluate(session, expression)) return;
    await pause(200);
  }
  throw new Error(description);
}
async function navigate(session, route) {
  await call("Page.navigate", { url: "http://localhost:3000" + route }, session);
  await until(session, "location.origin==='http://localhost:3000' && location.pathname===" + JSON.stringify(new URL(route, "http://localhost:3000").pathname) + " && document.readyState==='complete'", "Page did not load");
}
try {
  const active = path.join(profile, "DevToolsActivePort");
  for (let i=0;i<100 && !existsSync(active);i++) await pause(100);
  assert.ok(existsSync(active), "Headless Edge did not start");
  const [port, endpoint] = readFileSync(active,"utf8").trim().split(/\r?\n/);
  socket = new WebSocket("ws://127.0.0.1:" + port + endpoint);
  await new Promise((resolve,reject) => { socket.addEventListener("open",resolve,{once:true}); socket.addEventListener("error",reject,{once:true}); });
  socket.addEventListener("message",(event)=>{
    const message=JSON.parse(event.data);
    if (message.id && calls.has(message.id)) {
      const pending=calls.get(message.id); calls.delete(message.id); clearTimeout(pending.timer);
      if (message.error) pending.reject(new Error("Browser protocol failure: " + message.error.code)); else pending.resolve(message.result);
    } else if (message.method === "Runtime.exceptionThrown") exceptions++;
  });
  const sessions=[];
  for (const [actorIndex,handle] of handles.entries()) {
    const context=await call("Target.createBrowserContext");
    const target=await call("Target.createTarget",{url:"about:blank",browserContextId:context.browserContextId});
    const attached=await call("Target.attachToTarget",{targetId:target.targetId,flatten:true});
    const session=attached.sessionId; sessions.push(session);
    await call("Runtime.enable",{},session); await call("Page.enable",{},session);
    await navigate(session,"/sign-up");
    const signup=await evaluate(session,`(async()=>{ const r=await fetch('/api/auth/sign-up/email',{method:'POST',headers:{'content-type':'application/json','x-forwarded-for':${JSON.stringify('203.0.113.'+(actorIndex+100))}},body:JSON.stringify({name:${JSON.stringify('Phase 6 QA '+actorIndex)},handle:${JSON.stringify(handle)},email:${JSON.stringify(handle+"@example.test")},password:${JSON.stringify(password)}})}); return r.status; })()`);
    assert.equal(signup,200,"Browser sign-up failed");
    const own=await evaluate(session,"fetch('/api/v1/me').then(async r=>({status:r.status,handle:(await r.json()).handle}))");
    assert.equal(own.status,200); assert.equal(own.handle,handle);
  }
  report.checks.push("Nine actual browser contexts maintain separate accounts/cookies (controlled signup IP fixtures)");
  const [ada]=sessions;


  const exported=spawnSync("python",["-m","judge.authoring.export_reference_sources"],{encoding:"utf8",windowsHide:true,maxBuffer:1024*1024});
  assert.equal(exported.status,0,"Reference source export failed");const sources=JSON.parse(exported.stdout);
  const startsAt=new Date(Date.now()+75_000).toISOString();
  const created=spawnSync(process.execPath,["scripts/tournament-admin.mjs","create","--approved-local-admin","--id",tournamentId,"--name",tournamentName,"--difficulty","Easy","--starts-at",startsAt],{windowsHide:true,encoding:"utf8",maxBuffer:1024*1024});
  assert.equal(created.status,0,"Local organizer create failed (private output withheld)");
  report.scheduledStartsAt=startsAt;
  const card="Array.from(document.querySelectorAll('li')).find(e=>e.querySelector('h2')?.textContent==="+JSON.stringify(tournamentName)+")";
  async function clickCard(session,text){
    const check="(()=>{const c="+card+";return !!c&&Array.from(c.querySelectorAll('button')).some(b=>b.textContent.trim()==="+JSON.stringify(text)+"&&!b.disabled)})()";
    await until(session,check,"Card control unavailable: "+text,150);
    await evaluate(session,"(()=>{const c="+card+";Array.from(c.querySelectorAll('button')).find(b=>b.textContent.trim()==="+JSON.stringify(text)+").click();return true;})()");
  }
  async function snapshot(index=0){
    return evaluate(sessions[index],"fetch('/api/v1/tournaments/"+tournamentId+"/bracket').then(async r=>({status:r.status,data:await r.json()})).then(x=>{if(x.status!==200)throw new Error('Bracket unavailable');return x.data;})");
  }
  for(let i=0;i<sessions.length;i++){
    await navigate(sessions[i],"/tournaments?event="+tournamentId);
    await clickCard(sessions[i],i<8?"Register":"Join waitlist");
    await clickCard(sessions[i],"Check in");
  }
  await clickCard(sessions[7],"Registered · withdraw");
  await until(sessions[8],card+"?.textContent.includes('Registered · withdraw')","Waitlist did not promote the oldest entrant");
  await clickCard(sessions[7],"Join waitlist");await clickCard(sessions[7],"Check in");
  assert.equal((await snapshot(8)).registration.status,"registered");
  assert.equal((await snapshot(7)).registration.status,"waitlist");
  await navigate(ada,"/tournaments?event="+tournamentId);
  await until(ada,card+"?.textContent.includes('Checked in')","Check-in did not survive reload");
  report.checks.push("UI registration/check-in persists; capacity eight, FIFO promotion and waitlist rejoin work");
  console.log("PASS Attendance saved; waiting for the actual scheduled start");
  let state;
  for(let i=0;i<120;i++){state=await snapshot();if(state.state==="live")break;assert.notEqual(state.state,"cancelled","Scheduled event cancelled: "+state.reason);await pause(1000);}
  assert.equal(state.state,"live");assert.ok(Date.parse(state.serverTime)>=Date.parse(startsAt));
  assert.equal(state.players.length,8);assert.equal(state.matches.length,7);
  const seed=new Map(state.players.map(p=>[p.id,p.seed]));
  assert.deepEqual(state.matches.filter(m=>m.round===0).map(m=>[seed.get(m.aEntryId),seed.get(m.bEntryId)]),[[1,8],[4,5],[3,6],[2,7]]);
  assert.equal((await snapshot(7)).registration.status,"not_selected");
  report.checks.push("Real DB-clock schedule starts with exactly eight checked-in players and the specified seeded pairs");
  console.log("PASS Scheduled bracket is live; judging seven real matches");
  const actorByEntry=new Map(state.players.map(p=>[p.id,handles.indexOf(p.handle)]));
  assert.ok([...actorByEntry.values()].every(i=>i>=0));
  const games=new Map(),submitted=new Set();let draftChecked=false;
  for(let step=0;step<600;step++){
    state=await snapshot();
    assert.notEqual(state.state,"paused","Bracket unexpectedly paused: "+state.reason);
    assert.notEqual(state.state,"cancelled","Bracket unexpectedly cancelled");
    if(state.state==="completed")break;
    for(const m of state.matches.filter(m=>m.state==="ready"&&!games.has(m.id))){
      const a=actorByEntry.get(m.aEntryId),b=actorByEntry.get(m.bEntryId);
      for(const index of [a,b]){
        const session=sessions[index];
        if(await evaluate(session,"location.pathname!=='/tournaments'"))await navigate(session,"/tournaments?event="+tournamentId);
        await until(session,"Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()==='I am ready'&&!b.disabled)","Ready control did not load",150);
        await evaluate(session,"Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='I am ready').click(); true");
      }
      await until(sessions[a],"location.pathname==='/duel' && Boolean(new URLSearchParams(location.search).get('match'))","Ready players did not enter a duel",150);
      const id=await evaluate(sessions[a],"new URLSearchParams(location.search).get('match')");
      await until(sessions[b],"location.pathname==='/duel' && new URLSearchParams(location.search).get('match')==="+JSON.stringify(id),"Opponents entered different duels",150);
      games.set(m.id,{id,a,b});
    }
    for(const [slot,game] of games){
      if(submitted.has(slot))continue;
      const session=sessions[game.a];
      await until(session,"Boolean(globalThis.monaco?.editor.getModels().some(m=>m.uri.path.includes('duel-"+game.id+"')))","Tournament editor did not initialize",200);
      const first=await evaluate(session,"fetch('/api/v1/duels/"+game.id+"').then(r=>r.json())");
      const peer=await evaluate(sessions[game.b],"fetch('/api/v1/duels/"+game.id+"').then(r=>r.json())");
      assert.equal(first.kind,"tournament");assert.equal(first.problem.slug,peer.problem.slug);
      assert.equal(first.startsAt,peer.startsAt);assert.equal(first.deadlineAt,peer.deadlineAt);
      const source=sources[first.problem.slug];assert.ok(source);
      await evaluate(session,"globalThis.monaco.editor.getModels().find(m=>m.uri.path.includes('duel-"+game.id+"')).setValue("+JSON.stringify(source)+"); true");
      if(!draftChecked){
        await evaluate(session,"Array.from(document.querySelectorAll('a')).find(a=>a.getAttribute('href')==='/practice').click(); true");
        await until(session,"location.pathname==='/practice'","Activity navigation failed");
        await evaluate(session,"Array.from(document.querySelectorAll('a')).find(a=>a.getAttribute('href')==='/duel').click(); true");
        await until(session,"location.pathname==='/duel' && document.querySelector('[aria-labelledby=console-title]')!==null","Duel return did not recover",150);
        assert.equal(await evaluate(session,"globalThis.monaco.editor.getModels().find(m=>m.uri.path.includes('duel-"+game.id+"')).getValue()"),source);
        assert.equal((await evaluate(session,"fetch('/api/v1/duels/"+game.id+"').then(r=>r.json())")).deadlineAt,first.deadlineAt);
        await evaluate(session,"Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Run').click(); true");
        await until(session,"document.querySelector('[aria-labelledby=console-title]')?.textContent.includes('Sample result only.')","Sample Run did not finish",300);
        assert.notEqual((await snapshot()).matches.find(m=>m.id===slot).state,"completed");
        draftChecked=true;
      }
      await evaluate(session,"Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Submit').click(); true");
      await evaluate(session,"Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Send submission').click(); true");
      submitted.add(slot);
    }
    await pause(500);
  }
  assert.equal(state.state,"completed","Full bracket did not finish");
  assert.equal(submitted.size,7);assert.equal(state.matches.filter(m=>m.state==="completed").length,7);
  assert.equal(state.players.find(p=>p.id===state.championEntryId).seed,1);
  for(const game of games.values()){
    const result=await evaluate(sessions[game.a],"fetch('/api/v1/duels/"+game.id+"').then(r=>r.json())");
    assert.equal(result.state,"completed");assert.equal(result.reason,"accepted");assert.equal(result.ratingDelta,0);
    assert.equal(result.winnerId,result.participants.find(p=>p.isYou).userId);
    assert.equal(await evaluate(sessions[7],"fetch('/api/v1/duels/"+game.id+"').then(r=>r.status)"),404);
  }
  for(const session of sessions){
    assert.equal((await evaluate(session,"fetch('/api/v1/me').then(r=>r.json())")).rating,1200);
    assert.equal((await evaluate(session,"fetch('/api/v1/me/rating-history').then(r=>r.json())")).items.length,0);
  }
  const spectator=await snapshot(7);
  assert.ok(spectator.matches.every(m=>m.duelId===null));
  assert.ok(!/email|source|suiteHash|sessionId|runtimeVersion/.test(JSON.stringify(spectator)));
  report.checks.push("All seven actual gVisor accepted Submits advance once to a saved champion; no Elo or ledger changes");
  report.checks.push("Spectator bracket contains no private duel links, code, credentials or hidden-test data");
  report.checks.push("Sample Run does not advance; Activity return preserves Monaco draft and server deadline");
  await navigate(ada,"/tournaments?event="+tournamentId);
  await until(ada,"Array.from(document.querySelectorAll('section')).some(e=>e.getAttribute('aria-label')==="+JSON.stringify(tournamentName+" bracket")+")","Saved bracket did not reload");
  for(const width of report.widths){
    await call("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:false},ada);
    for(const theme of report.themes){
      await evaluate(ada,"document.documentElement.dataset.theme="+JSON.stringify(theme)+"; true");await pause(75);
      const overflow=await evaluate(ada,"document.documentElement.scrollWidth>innerWidth+1");
      if(overflow){
        const diagnosis=await evaluate(ada,"Array.from(document.querySelectorAll('body *')).filter(e=>!['SCRIPT','STYLE'].includes(e.tagName)&&e.getBoundingClientRect().right>innerWidth+1).slice(0,25).map(e=>({tag:e.tagName,className:typeof e.className==='string'?e.className:'',right:e.getBoundingClientRect().right,width:e.getBoundingClientRect().width}))");
        writeFileSync(".judge/tournament-overflow.json",JSON.stringify({width,theme,elements:diagnosis},null,2));
      }
      assert.equal(overflow,false,"Tournament overflow at "+width+" "+theme);
      assert.equal(await evaluate(ada,"Array.from(document.querySelectorAll('h1')).filter(e=>e.getClientRects().length).length"),1);
      if(width===390&&theme==="dark"){const shot=await call("Page.captureScreenshot",{format:"png",captureBeyondViewport:true},ada);writeFileSync(".judge/tournament-390-dark.png",Buffer.from(shot.data,"base64"));}
    }
  }
  report.checks.push("Persisted bracket reload, five widths/two themes and single page heading pass");
  assert.equal(exceptions,0,"Browser runtime exceptions occurred");
  report.checks.push("No browser runtime exceptions");
  writeFileSync(".judge/tournament-browser-qa.json",JSON.stringify({...report,verifiedAt:new Date().toISOString()},null,2)+"\n");
  for(const check of report.checks)console.log("PASS "+check);
} finally {
  if(socket?.readyState===1){try{await call("Browser.close");}catch{}socket.close();}
  edge.kill();
  process.loadEnvFile(".env.local");
  const cleanup="import {prisma} from './src/server/db/client.ts'; await prisma.tournament.deleteMany({where:{id:"+JSON.stringify(tournamentId)+",name:"+JSON.stringify(tournamentName)+"}}); await prisma.user.deleteMany({where:{handle:{in:"+JSON.stringify(handles)+"}}}); await prisma.$disconnect();";
  const cleaned=spawnSync(process.execPath,["--conditions=react-server","--import","tsx","--input-type=module","-e",cleanup],{windowsHide:true,stdio:"ignore"});
  if(cleaned.status!==0)console.error("QA cleanup needs inspection for the exact qa_p6_ nonce and tournament ID; no other records targeted.");
}
