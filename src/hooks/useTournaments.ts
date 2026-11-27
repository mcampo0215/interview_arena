"use client";
import { useEffect,useRef,useState } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";
import { authClient } from "@/lib/auth-client";
import type { TournamentDTO,TournamentListDTO,TournamentListInput } from "@/lib/validation/tournament";
async function request<T>(path:string,method?:string):Promise<T>{
 const response=await fetch("/api/v1/tournaments"+path,method?{method,headers:{"content-type":"application/json"},body:"{}"}:{cache:"no-store"});
 if(!response.ok){let text="Tournament service unavailable.";try{text=(await response.json()).error?.message??text;}catch{}throw new Error(text);}
 return response.json() as Promise<T>;
}
export function useTournaments(){
 const session=authClient.useSession(),owner=session.data?.user.id??"public",router=useRouter();
 const [filter,setFilter]=useState<TournamentListInput["filter"]>("upcoming"),[selected,setSelected]=useState<string|null>(null);
 const [list,setList]=useState<{key:string;page:TournamentListDTO}|null>(null),[detail,setDetail]=useState<{key:string;data:TournamentDTO}|null>(null);
 const [error,setError]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 const entered=useRef(new Set<string>()),listKey=JSON.stringify([owner,filter]),detailKey=JSON.stringify([owner,selected]);
 const page=list?.key===listKey?list.page:null,active=detail?.key===detailKey?detail.data:null;
 useEffect(()=>{const id=new URLSearchParams(window.location.search).get("event");if(id)Promise.resolve().then(()=>setSelected(id));},[]);
 useEffect(()=>{
  let cancelled=false;
  void request<TournamentListDTO>("?filter="+filter).then(value=>{
   if(cancelled)return;setList({key:listKey,page:value});setError("");
   setSelected(current=>current??value.items[0]?.id??null);
  }).catch((e:unknown)=>{if(!cancelled)setError(e instanceof Error?e.message:"Could not load events.");});
  return()=>{cancelled=true;};
 },[filter,listKey,revision]);
 useEffect(()=>{
  if(!selected)return;
  let cancelled=false;
  function receive(data:TournamentDTO){
   if(cancelled||data.id!==selected)return;
   setDetail(old=>old?.key===detailKey&&(old.data.sequence>data.sequence||old.data.serverTime>data.serverTime)?old:{key:detailKey,data});
  }
  async function refresh(){try{receive(await request<TournamentDTO>("/"+selected+"/bracket"));}catch(e){if(!cancelled)setError(e instanceof Error?e.message:"Could not load bracket.");}}
  void refresh();const timer=setInterval(()=>{if(!document.hidden)void refresh();},2000);
  const socket=owner!=="public"?io("http://localhost:3001",{transports:["websocket"],withCredentials:true}):null;
  socket?.on("connect",()=>socket.emit("watch_tournament",selected));socket?.on("tournament_snapshot",receive);
  return()=>{cancelled=true;clearInterval(timer);socket?.disconnect();};
 },[selected,owner,detailKey]);
 const game=active?.matches.find(m=>m.state==="active"&&m.youReady&&m.duelId)?.duelId;
 useEffect(()=>{
  if(!game||owner==="public"||entered.current.has(owner+":"+game))return;
  entered.current.add(owner+":"+game);router.push("/duel?match="+encodeURIComponent(game));
 },[game,owner,router]);
 async function act(id:string,action:"register"|"withdraw"|"check-in"|"ready",matchId?:string){
  if(busy)return;setBusy(true);setError("");
  const path=action==="ready"?"/"+id+"/matches/"+matchId+"/ready":"/"+id+"/registration"+(action==="check-in"?"/check-in":"");
  try{
   const data=await request<TournamentDTO>(path,action==="withdraw"?"DELETE":"POST");
   setSelected(id);setDetail({key:JSON.stringify([owner,id]),data});setRevision(n=>n+1);
   window.history.replaceState(null,"","/tournaments?event="+encodeURIComponent(id));
   setMessage(action==="ready"?"Ready check saved.":action==="check-in"?"Check-in saved.":action==="withdraw"?"Withdrawal saved.":"Registration saved.");
  }catch(e){setError(e instanceof Error?e.message:"Tournament request failed.");}finally{setBusy(false);}
 }
 async function more(){
  if(!page?.nextCursor||busy)return;setBusy(true);
  try{const data=await request<TournamentListDTO>("?filter="+filter+"&cursor="+encodeURIComponent(page.nextCursor));
   setList(old=>old?.key===listKey?{key:listKey,page:{items:[...old.page.items,...data.items],nextCursor:data.nextCursor}}:old);
  }catch(e){setError(e instanceof Error?e.message:"Could not load more events.");}finally{setBusy(false);}
 }
 return {page,active,selected,filter,setFilter,busy,error,message,loading:!page,authPending:session.isPending,signedIn:owner!=="public",act,more,
  refresh:()=>setRevision(n=>n+1),
  select(id:string){setSelected(id);setError("");window.history.replaceState(null,"","/tournaments?event="+encodeURIComponent(id));}};
}
