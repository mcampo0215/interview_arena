// Real isolated browser contexts against the local app; creates and deletes only named QA accounts.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
const nonce = randomBytes(4).toString("hex");
const handles = ["qa_p5_a_" + nonce, "qa_p5_b_" + nonce];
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
const report = { contexts: 2, widths: [360,390,768,1024,1440], themes: ["light","dark"], checks: [] };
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
  for (const handle of handles) {
    const context=await call("Target.createBrowserContext");
    const target=await call("Target.createTarget",{url:"about:blank",browserContextId:context.browserContextId});
    const attached=await call("Target.attachToTarget",{targetId:target.targetId,flatten:true});
    const session=attached.sessionId; sessions.push(session);
    await call("Runtime.enable",{},session); await call("Page.enable",{},session);
    await navigate(session,"/sign-up");
    const signup=await evaluate(session,`(async()=>{ const r=await fetch('/api/auth/sign-up/email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'Phase 5 QA',handle:${JSON.stringify(handle)},email:${JSON.stringify(handle+"@example.test")},password:${JSON.stringify(password)}})}); return r.status; })()`);
    assert.equal(signup,200,"Browser sign-up failed");
    const own=await evaluate(session,"fetch('/api/v1/me').then(async r=>({status:r.status,handle:(await r.json()).handle}))");
    assert.equal(own.status,200); assert.equal(own.handle,handle);
  }
  report.checks.push("Two actual browser contexts maintain independent authenticated sessions");
  const [ada,bob]=sessions;

  const exported = spawnSync("python", ["-m","judge.authoring.export_reference_sources"], { encoding:"utf8",windowsHide:true,maxBuffer:1024*1024 });
  assert.equal(exported.status,0,"Reference export failed");
  const sources = JSON.parse(exported.stdout);
  await navigate(ada,"/duel"); await navigate(bob,"/duel");
  for(const session of sessions) await until(session,"Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()==='Find ranked opponent')","Ranked lobby did not load");
  for(const session of sessions) await evaluate(session,"Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Find ranked opponent').click(); true");
  await until(ada,"Boolean(new URLSearchParams(location.search).get('match')) && Boolean(globalThis.monaco?.editor.getModels().some(m=>m.uri.path.includes('duel-')))","Ranked host did not receive a match",250);
  const id=await evaluate(ada,"new URLSearchParams(location.search).get('match')");
  await until(bob,"Boolean(globalThis.monaco?.editor.getModels().some(m=>m.uri.path.includes('duel-"+id+"')))","Ranked guest editor did not start",200);
  const one = await evaluate(ada,"fetch('/api/v1/duels/"+id+"').then(r=>r.json())");
  const two = await evaluate(bob,"fetch('/api/v1/duels/"+id+"').then(r=>r.json())");
  assert.equal(one.problem.slug,two.problem.slug);
  assert.equal(one.startsAt,two.startsAt); assert.equal(one.deadlineAt,two.deadlineAt);
  assert.notEqual(one.participants.find(p=>p.isYou).userId,two.participants.find(p=>p.isYou).userId);
  assert.ok(one.participants.every(p=>p.connected));
  report.checks.push("Actual UI ranked queue pairs two accounts into the same server-selected problem/start/deadline");
  const source = sources[one.problem.slug];
  assert.ok(source);
  await evaluate(ada,"globalThis.monaco.editor.getModels().find(m=>m.uri.path.includes('duel-"+id+"')).setValue("+JSON.stringify(source)+"); true");
  const entry = one.problem.starterCode.match(/def ([a-zA-Z_][a-zA-Z_0-9]*)/)[1];
  const wrong = "def "+entry+"(*args): return None";
  await evaluate(bob,"globalThis.monaco.editor.getModels().find(m=>m.uri.path.includes('duel-"+id+"')).setValue("+JSON.stringify(wrong)+"); true");
  await evaluate(bob,"Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Run').click(); true");
  await until(bob,"document.querySelector('[aria-labelledby=console-title]')?.textContent.includes('Sample run complete.')","Guest real Run failed",300);
  assert.equal((await evaluate(ada,"fetch('/api/v1/duels/"+id+"').then(r=>r.json())")).state,"active");
  report.checks.push("Independent guest code is actually judged; Run never ends the duel");
  for (const width of report.widths) {
    await call("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:false},ada);
    for (const theme of report.themes) {
      await evaluate(ada,"document.documentElement.dataset.theme="+JSON.stringify(theme)+"; true");
      await pause(100);
      const layout=await evaluate(ada,"({overflow:document.documentElement.scrollWidth>innerWidth+1,h1:[...document.querySelectorAll('h1')].filter(e=>e.getClientRects().length).length})");
      assert.equal(layout.overflow,false,"Overflow at "+width+" "+theme); assert.equal(layout.h1,1);
      if(width===390 && theme==="dark") {
        const screenshot=await call("Page.captureScreenshot",{format:"png"},ada);
        writeFileSync(".judge/ranked-390-dark.png",Buffer.from(screenshot.data,"base64"));
      }
    }
  }
  report.checks.push("Real active duel passes five widths and both themes");
  await evaluate(ada,"Array.from(document.querySelectorAll('a')).find(a=>a.getAttribute('href')==='/practice').click(); true");
  await until(ada,"location.pathname==='/practice'","Activity navigation failed");
  await pause(1200);
  await evaluate(ada,"Array.from(document.querySelectorAll('a')).find(a=>a.getAttribute('href')==='/duel').click(); true");
  await until(ada,"location.pathname==='/duel' && Boolean(globalThis.monaco?.editor.getModels().some(m=>m.uri.path.includes('duel-"+id+"')))","Room reconnect failed",200);
  await until(ada,"document.querySelector('[aria-label=\\\"Time remaining\\\"]')!==null","Room snapshot not restored");
  assert.equal(await evaluate(ada,"globalThis.monaco.editor.getModels().find(m=>m.uri.path.includes('duel-"+id+"')).getValue()"),source);
  const returned = await evaluate(ada,"fetch('/api/v1/duels/"+id+"').then(r=>r.json())");
  assert.equal(returned.deadlineAt,one.deadlineAt);
  assert.ok(Date.parse(returned.serverTime)>Date.parse(one.serverTime));
  report.checks.push("Activity leave/return reconnects without pausing deadline or losing the Monaco draft");
  await evaluate(ada,"Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Run').click(); true");
  await until(ada,"document.querySelector('[aria-labelledby=console-title]')?.textContent.includes('Sample run complete.')","Host real Run failed",300);
  await evaluate(ada,"Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Submit').click(); true");
  await evaluate(ada,"Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Send submission').click(); true");
  await until(ada,"document.querySelector('h1')?.textContent==='You win'","Accepted submission did not settle host result",600);
  await until(bob,"document.querySelector('h1')?.textContent==='Opponent wins'","Guest did not receive saved result",100);
  const result = await evaluate(ada,"fetch('/api/v1/duels/"+id+"').then(r=>r.json())");
  assert.equal(result.reason,"accepted"); assert.equal(result.winnerId,result.participants.find(p=>p.isYou).userId);
  const progress = await evaluate(ada,"fetch('/api/v1/me/progress').then(r=>r.json())");
  assert.equal(progress.items.find(p=>p.slug===one.problem.slug)?.status,"solved");
  const peer = await evaluate(bob,"fetch('/api/v1/me/progress').then(r=>r.json())");
  assert.equal(peer.items.length,0);
  for (const session of sessions) {
    const own = await evaluate(session,"fetch('/api/v1/me').then(r=>r.json())"); assert.equal(own.rating,session===ada?16:0);
  }
  report.checks.push("Actual gVisor acceptance settles one winner, private progress and exactly-once +16/0 ratings at the zero floor");
  await navigate(bob,"/duel?match="+id);
  await until(bob,"document.querySelector('h1')?.textContent==='Opponent wins'","Saved result did not survive reload");

  const ratings=await evaluate(ada,"fetch('/api/v1/me/rating-history').then(r=>r.json())");
  assert.equal(ratings.items.length,1); assert.equal(ratings.items[0].delta,16);
  const history=await evaluate(ada,"fetch('/api/v1/me/matches').then(r=>r.json())");
  assert.equal(history.items[0].id,id); assert.equal(history.items[0].outcome,"Win");
  const standings=await evaluate(ada,"fetch('/api/v1/rankings').then(r=>r.json())");
  assert.equal(standings.items.find(r=>r.handle===handles[0]).rating,16);
  const hidden=await evaluate(ada,"fetch('/api/v1/me',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({showRating:false})}).then(r=>r.status)");
  assert.equal(hidden,200);
  const privacy=await evaluate(bob,"fetch('/api/v1/rankings?q="+handles[0]+"').then(r=>r.json())");
  assert.equal(privacy.items.length,0);
  await evaluate(ada,"fetch('/api/v1/me',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({showRating:true})}).then(r=>r.status)");
  report.checks.push("Real leaderboard, own history and rating ledger reconcile; hidden rating disappears publicly");
  for(const route of ["/profile","/rankings"]) {
    await navigate(ada,route);
    await until(ada,route==="/profile" ? "document.body.textContent.includes('Ranked rating history') && Array.from(document.querySelectorAll('a')).some(a=>a.textContent==='View result')" : "document.querySelector('table')!==null","Real "+route+" data did not load");
    if(route==="/profile") {
      assert.ok(await evaluate(ada,"Array.from(document.querySelectorAll('li')).some(e=>e.textContent.includes('Ranked Victory')&&e.textContent.includes('(unlocked)'))"));
    }
    if(route==="/rankings"){
      const selector="(()=>{const label=Array.from(document.querySelectorAll('label')).find(l=>l.textContent==='Tier');return document.getElementById(label.htmlFor)})()";
      assert.equal(await evaluate(ada,selector+".options.length"),22);
      await evaluate(ada,"(()=>{const input=document.querySelector('input[type=search]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,"+JSON.stringify(handles[0])+");input.dispatchEvent(new Event('input',{bubbles:true}));const select="+selector+";select.value='Zenith 3';select.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
      await until(ada,"document.body.textContent.includes('No players match') && Array.from(document.querySelectorAll('[role=status]')).some(p=>p.textContent==='Showing 0 of 0 ranked players')","Top division filter did not show an honest empty result");
      await evaluate(ada,"(()=>{const select="+selector+";select.value='Bronze 1';select.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
      await until(ada,"Boolean(document.querySelector('table')) && document.body.textContent.includes("+JSON.stringify(handles[0])+") && document.body.textContent.includes('Bronze 1')","Bronze division filter did not restore the real winner");
      await evaluate(ada,"(()=>{const input=document.querySelector('input[type=search]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'');input.dispatchEvent(new Event('input',{bubbles:true}));const select="+selector+";select.value='all';select.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
      await until(ada,"Boolean(document.querySelector('table')) && document.body.textContent.includes("+JSON.stringify(handles[0])+")","All-tier results did not recover");
      report.checks.push("All twenty-one division options are present; highest-division empty filtering and Bronze 1/all recovery work");
    }
    for(const width of report.widths) {
      await call("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:false},ada);
      for(const theme of report.themes) {
        await evaluate(ada,"document.documentElement.dataset.theme="+JSON.stringify(theme)+"; true");
        await pause(75);
        assert.equal(await evaluate(ada,"document.documentElement.scrollWidth>innerWidth+1"),false,"Overflow in "+route+" "+width+" "+theme);
      }
    }
  }
  report.checks.push("Signed-in profile uses real history/achievements; profile and rankings pass five widths and both themes");
  assert.equal(exceptions,0,"Browser runtime exceptions occurred");
  report.checks.push("Saved result survives reload; no browser runtime exceptions");
  writeFileSync(".judge/ranked-browser-qa.json",JSON.stringify({...report,verifiedAt:new Date().toISOString()},null,2)+"\n");
  for(const check of report.checks) console.log("PASS "+check);
} finally {
  if (socket?.readyState===1) { try { await call("Browser.close"); } catch {} socket.close(); }
  edge.kill();
  process.loadEnvFile(".env.local");
  const cleanup=`import {prisma} from './src/server/db/client.ts'; await prisma.user.deleteMany({where:{handle:{in:${JSON.stringify(handles)}}}}); await prisma.$disconnect();`;
  const cleaned=spawnSync(process.execPath,["--conditions=react-server","--import","tsx","--input-type=module","-e",cleanup],{windowsHide:true,stdio:"ignore"});
  if (cleaned.status!==0) console.error("QA account cleanup needs inspection for prefix qa_p5_ (no other accounts targeted).");
}
