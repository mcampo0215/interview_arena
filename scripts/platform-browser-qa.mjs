// Real isolated browser contexts against the local app; creates and deletes only named QA accounts.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomBytes, randomUUID } from "node:crypto";
const nonce = randomBytes(4).toString("hex");
const handles = ["qa_p7_a_" + nonce, "qa_p7_b_" + nonce];
const tournamentId=randomUUID(),tournamentName="Phase 7 QA WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW "+nonce;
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
const report = { contexts: 3, widths: [360,390,768,1024,1440], themes: ["light","dark"], checks: [] };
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
  await until(session, "location.origin==='http://localhost:3000' && location.pathname===" + JSON.stringify(route) + " && document.readyState==='complete'", "Page did not load");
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
    await call("Network.enable",{},session); await call("Network.setExtraHTTPHeaders",{headers:{"x-forwarded-for":"203.0.113."+(130+actorIndex)}},session);
    await navigate(session,"/sign-up");
    const signup=await evaluate(session,`(async()=>{ const r=await fetch('/api/auth/sign-up/email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'Phase 3 QA',handle:${JSON.stringify(handle)},email:${JSON.stringify(handle+"@example.test")},password:${JSON.stringify(password)}})}); return r.status; })()`);
    assert.equal(signup,200,"Browser sign-up failed");
    const own=await evaluate(session,"fetch('/api/v1/me').then(async r=>({status:r.status,handle:(await r.json()).handle}))");
    assert.equal(own.status,200); assert.equal(own.handle,handle);
  }
  report.checks.push("Two actual browser contexts maintain independent authenticated sessions");
  const [ada,bob]=sessions;

  await call("Network.enable",{},ada); await call("Network.enable",{},bob);
  const exported=spawnSync("python",["-m","judge.authoring.export_reference_sources"],{encoding:"utf8",windowsHide:true,maxBuffer:1024*1024});
  assert.equal(exported.status,0); const sources=JSON.parse(exported.stdout);
  async function skills(session){return evaluate(session,"fetch('/api/v1/me/skills').then(r=>r.json())");}
  await navigate(ada,"/coach");
  await until(ada,"document.body.textContent.includes('No submissions yet.')","Empty coach state missing");
  assert.equal((await skills(ada)).totals.attempts,0);
  assert.equal((await skills(bob)).totals.attempts,0);
  report.checks.push("Separate authenticated users start with honest empty coach evidence");
  async function workspace(session,slug,code){
    await navigate(session,"/practice/"+slug);
    await until(session,"Boolean(globalThis.monaco?.editor.getModels().some(m=>m.uri.path.includes("+JSON.stringify(slug)+")))","Monaco unavailable");
    await evaluate(session,"globalThis.monaco.editor.getModels().find(m=>m.uri.path.includes("+JSON.stringify(slug)+")).setValue("+JSON.stringify(code)+"); true");
  }
  async function send(session,label){
    await evaluate(session,"Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==="+JSON.stringify(label)+").click(); true");
  }
  await workspace(ada,"ticket-pair-budget",sources["ticket-pair-budget"]);
  await send(ada,"Run");
  await until(ada,"document.querySelector('[aria-labelledby=console-title]')?.textContent.includes('Sample run complete.')","Sample Run failed",300);
  assert.equal((await skills(ada)).totals.attempts,0);
  await workspace(ada,"ticket-pair-budget","def ticket_pair(prices,budget): return [-1,-1]");
  await send(ada,"Submit");
  await until(ada,"document.querySelector('[aria-labelledby=console-title]')?.textContent.includes('Submission complete.')","Wrong Submit failed",300);
  assert.equal((await skills(ada)).totals.attempts,1);
  await workspace(ada,"ticket-pair-budget",sources["ticket-pair-budget"]);
  await send(ada,"Submit");
  await until(ada,"document.querySelector('[aria-labelledby=console-title]')?.textContent.toLowerCase().includes('accepted') && document.querySelector('[aria-labelledby=console-title]')?.textContent.includes('Submission complete.')","Accepted Submit failed",300);
  await workspace(bob,"balance-point-index",sources["balance-point-index"]);
  await send(bob,"Submit");
  await until(bob,"document.querySelector('[aria-labelledby=console-title]')?.textContent.toLowerCase().includes('accepted') && document.querySelector('[aria-labelledby=console-title]')?.textContent.includes('Submission complete.')","Peer Submit failed",300);
  const a=await skills(ada),b=await skills(bob);
  assert.deepEqual(a.totals,{attempts:2,accepted:1,solvedProblems:1,totalProblems:18});
  assert.deepEqual(b.totals,{attempts:1,accepted:1,solvedProblems:1,totalProblems:18});
  assert.equal(a.topics.find(t=>t.topic==="Hash Maps").acceptanceRate,50);
  assert.equal(b.topics.find(t=>t.topic==="Hash Maps").attempts,0);
  assert.ok(!JSON.stringify(a).includes("code"));
  report.checks.push("Actual gVisor Run is excluded; wrong/accepted Submits reconcile to 50% and remain account-private");
  const draft=sources["ticket-pair-budget"]+"\n# Phase 7 Activity draft";
  await evaluate(ada,"globalThis.monaco.editor.getModels().find(m=>m.uri.path.includes('ticket-pair-budget')).setValue("+JSON.stringify(draft)+"); Array.from(document.querySelectorAll('a')).find(a=>a.getAttribute('href')==='/coach').click(); true");
  await until(ada,"location.pathname==='/coach' && document.body.textContent.includes('1 accepted / 2 submissions')","Coach UI did not reconcile actual evidence");
  await evaluate(ada,"history.back(); true");
  await until(ada,"location.pathname==='/practice/ticket-pair-budget' && Boolean(globalThis.monaco?.editor.getModels().length)","Activity return failed");
  assert.equal(await evaluate(ada,"globalThis.monaco.editor.getModels().find(m=>m.uri.path.includes('ticket-pair-budget')).getValue()"),draft);
  report.checks.push("Coach UI reconciles stored verdicts and Activity return preserves Monaco draft");
  const created=spawnSync(process.execPath,["scripts/tournament-admin.mjs","create","--approved-local-admin","--id",tournamentId,"--name",tournamentName,"--difficulty","Easy","--starts-at",new Date(Date.now()+7200_000).toISOString()],{windowsHide:true,encoding:"utf8",maxBuffer:1024*1024});
  assert.equal(created.status,0,"Public schedule fixture could not be created");
  await navigate(ada,"/");
  await until(ada,"document.body.textContent.includes("+JSON.stringify(tournamentName)+")","Home did not load the real schedule");
  const publicData=await evaluate(ada,"fetch('/api/v1/home').then(r=>r.json())");
  assert.ok(publicData.tournaments.some(t=>t.id===tournamentId));
  assert.ok(!/userId|opponent|winnerId|handle|rating|source|email|suiteHash/.test(JSON.stringify(publicData)));
  report.checks.push("Home shows real catalog/scheduled tournament, without private activity or fictional match previews");
  const routes=["/","/practice","/practice/ticket-pair-budget","/duel","/tournaments","/rankings","/coach","/profile"];
  for(const [routeIndex,route]of routes.entries()){
    // Controlled IP fixtures avoid consuming one real browser IP's auth budget during the regression sweep.
    await call("Network.setExtraHTTPHeaders",{headers:{"x-forwarded-for":"203.0.113."+(150+routeIndex)}},ada);
    await navigate(ada,route);
    if(route==="/coach")await until(ada,"document.body.textContent.includes('1 accepted / 2 submissions')","Coach reload lost evidence");
    if(route==="/profile")await until(ada,"document.body.textContent.includes('Practiced topics')","Profile topic integration missing");
    await pause(200);
    assert.equal(await evaluate(ada,"/no LLM|deterministic suggestions|backend judging|server-owned|Frontend prototype/.test(document.querySelector('main').innerText)"),false,"Development copy remained on "+route);
    for(const width of report.widths){
      await call("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:false},ada);
      for(const theme of report.themes){
        await evaluate(ada,"document.documentElement.dataset.theme="+JSON.stringify(theme)+"; true");await pause(75);
        const layout=await evaluate(ada,"({overflow:document.documentElement.scrollWidth>innerWidth+1,h1:[...document.querySelectorAll('h1')].filter(e=>e.getClientRects().length).length})");
        assert.equal(layout.overflow,false,"Horizontal overflow: "+route+" "+width+" "+theme);
        assert.equal(layout.h1,1,"Page heading: "+route);
        if(route==="/"&&width===390&&theme==="dark"){const shot=await call("Page.captureScreenshot",{format:"png",captureBeyondViewport:true},ada);writeFileSync(".judge/home-copy-390-dark.png",Buffer.from(shot.data,"base64"));}
        if(route==="/coach"&&width===390&&theme==="dark"){
          const shot=await call("Page.captureScreenshot",{format:"png",captureBeyondViewport:true},ada);
          writeFileSync(".judge/coach-390-dark.png",Buffer.from(shot.data,"base64"));
        }
      }
    }
  }
  report.checks.push("All eight screens pass five widths and both themes, including real coach/profile and long event name");
  await navigate(ada,"/");
  await call("Emulation.setDeviceMetricsOverride",{width:390,height:900,deviceScaleFactor:1,mobile:false},ada);
  await until(ada,"Boolean(document.querySelector('button[aria-label=\"Open menu\"]'))","Mobile menu missing");
  await evaluate(ada,"document.querySelector('button[aria-label=\"Open menu\"]').click(); true");
  assert.ok(await evaluate(ada,"document.querySelector('button[aria-label=\"Close menu\"]')?.getAttribute('aria-expanded')==='true'"));
  await call("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",code:"Escape"},ada);
  await call("Input.dispatchKeyEvent",{type:"keyUp",key:"Escape",code:"Escape"},ada);
  await until(ada,"document.activeElement?.getAttribute('aria-label')==='Open menu'","Escape did not restore menu focus");
  await evaluate(ada,"Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('Pause animations')).click(); true");
  assert.equal(await evaluate(ada,"document.querySelector('[data-motion]')?.getAttribute('data-motion')"),"paused");
  await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]},ada);
  await pause(100);
  assert.ok(await evaluate(ada,"parseFloat(getComputedStyle(document.querySelector('.animate-ticker')).animationDuration)<=0.001"));
  report.checks.push("Mobile menu Escape/focus, animation pause and reduced-motion ticker behavior pass");
  const anonymousContext=await call("Target.createBrowserContext");
  const anonymousTarget=await call("Target.createTarget",{url:"about:blank",browserContextId:anonymousContext.browserContextId});
  const anonymous=(await call("Target.attachToTarget",{targetId:anonymousTarget.targetId,flatten:true})).sessionId;
  await call("Runtime.enable",{},anonymous);await call("Page.enable",{},anonymous);
  await navigate(anonymous,"/coach");
  await until(anonymous,"document.body.textContent.includes('Find your next problem')","Signed-out coach prompt missing");
  assert.equal(await evaluate(anonymous,"fetch('/api/v1/me/skills').then(r=>r.status)"),401);

  await navigate(anonymous,"/profile");
  await until(anonymous,"document.body.textContent.includes('This is a demo profile.')","Demo profile notice missing");
  await navigate(anonymous,"/duel");
  await until(anonymous,"Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()==='Try a demo match')","Demo entry missing");
  await evaluate(anonymous,"Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Try a demo match').click(); true");
  await until(anonymous,"document.body.textContent.includes('Code is not tested and ratings do not change.')","Demo limits missing");
  report.checks.push("Demo profile and scripted match keep clear, concise labels");

  await navigate(anonymous,"/missing-page-"+nonce);
  await until(anonymous,"document.querySelector('h1')?.textContent.replace(/\\s+/g,' ').trim()==='Page not found.'","Friendly 404 heading missing");
  assert.ok(await evaluate(anonymous,"Array.from(document.querySelectorAll('a')).some(a=>a.textContent.trim()==='Back home'&&a.getAttribute('href')==='/')"));
  report.checks.push("404 screen uses a clear heading and Back home action");
  // Controlled network failure fixture checks recovery copy; no service is actually stopped.
  await call("Network.enable",{},anonymous);
  await call("Network.setBlockedURLs",{urls:["*api/v1/home*"]},anonymous);
  await navigate(anonymous,"/");
  await until(anonymous,"document.body.textContent.includes('Could not load the problems and tournaments. Please try again.')","Home failure message missing");
  await call("Network.setBlockedURLs",{urls:[]},anonymous);
  await evaluate(anonymous,"Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Retry').click(); true");
  await until(anonymous,"document.body.textContent.includes('Ticket Pair Budget')","Home retry did not restore catalog");
  report.checks.push("Controlled request-blocking fixture shows a clear error and Retry restores the home overview");
  assert.equal(exceptions,0,"Browser runtime exceptions occurred");
  report.checks.push("Signed-out coach prompts for authentication, with no substituted demo scores; zero runtime exceptions");
  writeFileSync(".judge/platform-browser-qa.json",JSON.stringify({...report,verifiedAt:new Date().toISOString()},null,2)+"\n");
  for(const check of report.checks)console.log("PASS "+check);
} finally {
  if (socket?.readyState===1) { try { await call("Browser.close"); } catch {} socket.close(); }
  edge.kill();
  process.loadEnvFile(".env.local");
  const cleanup="import {prisma} from './src/server/db/client.ts'; await prisma.tournament.deleteMany({where:{id:"+JSON.stringify(tournamentId)+",name:"+JSON.stringify(tournamentName)+"}}); await prisma.user.deleteMany({where:{handle:{in:"+JSON.stringify(handles)+"}}}); await prisma.$disconnect();";
  const cleaned=spawnSync(process.execPath,["--conditions=react-server","--import","tsx","--input-type=module","-e",cleanup],{windowsHide:true,stdio:"ignore"});
  if (cleaned.status!==0) console.error("QA account cleanup needs inspection for prefix qa_p7_ (no other accounts targeted).");
}
