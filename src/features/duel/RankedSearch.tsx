"use client";
import { useEffect,useRef,useState } from "react";
import Link from "next/link";
import { io } from "socket.io-client";
import { Button } from "@/components/ui/Button";
import { duelRequest } from "@/hooks/usePrivateDuel";
import type { Difficulty } from "@/types";
import type { QueueDTO } from "@/lib/validation/competition";
export function RankedSearch({ userId,difficulty,onMatch,onDemo }: {userId:string|null;difficulty:Difficulty;onMatch:(id:string)=>void;onDemo:()=>void}) {
  const [ticket,setTicket]=useState<QueueDTO|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const key=useRef<string|null>(null),matchRef=useRef(onMatch);
  useEffect(()=>{matchRef.current=onMatch;},[onMatch]);
  useEffect(()=>{
    if(!userId)return;
    let cancelled=false;
    void duelRequest<QueueDTO|null>("queue").then(q=>{if(!cancelled)setTicket(q);}).catch(()=>{});
    return()=>{cancelled=true;};
  },[userId]);
  const waiting=ticket?.state==="waiting";
  const ticketId=ticket?.id;
  useEffect(()=>{
    if(!userId||!waiting||!ticketId)return;
    let cancelled=false;
    function receive(q:QueueDTO){
      if(cancelled||q.id!==ticketId)return;
      setTicket(q); if(q.state==="matched"&&q.duelId)matchRef.current(q.duelId);
    }
    async function beat(){try{receive(await duelRequest<QueueDTO>("queue/"+ticketId+"/heartbeat",{}));}catch(e){if(!cancelled)setError(e instanceof Error?e.message:"Queue unavailable.");}}
    void beat(); const timer=setInterval(()=>void beat(),5000);
    const socket=io("http://localhost:3001",{transports:["websocket"],withCredentials:true});
    socket.on("connect",()=>socket.emit("watch_queue",ticketId));
    socket.on("queue_snapshot",receive);
    return()=>{cancelled=true;clearInterval(timer);socket.disconnect();};
  },[userId,waiting,ticketId]); // A queue ticket is immutable for this effect.
  async function join(){
    if(busy)return;setBusy(true);setError("");key.current??=crypto.randomUUID();
    try{const q=await duelRequest<QueueDTO>("queue",{difficulty,idempotencyKey:key.current});setTicket(q);key.current=null;
      if(q.duelId&&q.state==="matched")matchRef.current(q.duelId);
    }catch(e){setError(e instanceof Error?e.message:"Could not join ranked queue.");}finally{setBusy(false);}
  }
  async function cancel(){
    if(!ticket||busy)return;setBusy(true);
    try{const response=await fetch("/api/v1/duels/queue/"+ticket.id,{method:"DELETE"});
      const q=await response.json();if(!response.ok)throw new Error(q.error?.message??"Could not cancel queue.");
      setTicket(q as QueueDTO);if(q.state==="matched"&&q.duelId)matchRef.current(q.duelId);
    }catch(e){setError(e instanceof Error?e.message:"Could not cancel queue.");}finally{setBusy(false);}
  }
  return <div className="space-y-4">
    {userId?<Button size="lg" disabled={busy} onClick={()=>void(waiting?cancel():join())}>{waiting?"Cancel ranked search":"Find ranked opponent"}</Button>
      :<Link href="/sign-in?next=/duel" className="inline-block rounded-full bg-ink px-5 py-3 font-bold text-paper">Sign in for ranked play</Link>}
    <p role="status" className="text-sm text-muted">{waiting?"Searching for a real player · "+ticket.difficulty+". Leaving this page expires the queue after 20 seconds.":"Ranked matches update Elo (K=32). One queue or active duel per account."}</p>
    {ticket?.state==="expired"?<p role="status" className="text-sm">Your search expired. Join again when ready.</p>:null}
    {error?<p role="alert" className="text-sm">{error}</p>:null}
    <Button variant="secondary" onClick={onDemo}>Play a demo bot instead</Button>
  </div>;
}
