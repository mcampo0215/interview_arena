"use client";
import { useEffect,useState,type ComponentProps } from "react";
import { ProfileView,type ProfileAccount } from "./ProfileView";
import type { AchievementDTO,MatchesDTO,RatingHistoryDTO } from "@/lib/validation/competition";
type DemoProps=Omit<ComponentProps<typeof ProfileView>,"account">;
async function read<T>(path:string):Promise<T>{
  const response=await fetch("/api/v1/me/"+path,{cache:"no-store"});
  if(!response.ok)throw new Error("Could not load your competition history. Retry to refresh.");
  return response.json() as Promise<T>;
}
export function RealProfile({account,demoProps}:{account:ProfileAccount;demoProps:DemoProps}){
  const [data,setData]=useState<{matches:MatchesDTO;ratings:RatingHistoryDTO;awards:AchievementDTO[]}|null>(null);
  const [error,setError]=useState(""),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
  useEffect(()=>{
    let cancelled=false;
    void Promise.all([read<MatchesDTO>("matches"),read<RatingHistoryDTO>("rating-history"),read<{items:AchievementDTO[]}>("achievements")])
      .then(([matches,ratings,awards])=>{if(!cancelled){setData({matches,ratings,awards:awards.items});setError("");}})
      .catch((e:unknown)=>{if(!cancelled)setError(e instanceof Error?e.message:"History unavailable.");});
    return()=>{cancelled=true;};
  },[account.me.id,revision]);
  async function more(kind:"matches"|"ratings"){
    const cursor=kind==="matches"?data?.matches.nextCursor:data?.ratings.nextCursor;
    if(!cursor||busy)return;setBusy(true);
    try{
      if(kind==="matches"){const next=await read<MatchesDTO>("matches?cursor="+encodeURIComponent(cursor));setData(old=>old?{...old,matches:{items:[...old.matches.items,...next.items],nextCursor:next.nextCursor}}:old);}
      else{const next=await read<RatingHistoryDTO>("rating-history?cursor="+encodeURIComponent(cursor));setData(old=>old?{...old,ratings:{items:[...old.ratings.items,...next.items],nextCursor:next.nextCursor}}:old);}
    }catch(e){setError(e instanceof Error?e.message:"Could not load more history.");}finally{setBusy(false);}
  }
  const ratings=[...(data?.ratings.items??[])].reverse();
  const history=ratings.length?[ratings[0].before,...ratings.map(r=>r.after)]:[account.me.rating];
  const matches=(data?.matches.items??[]).map(r=>({...r,ranked:r.kind==="ranked",durationLabel:Math.floor(r.durationSec/60)+":"+String(r.durationSec%60).padStart(2,"0")}));
  return <div className="space-y-6">
    {error?<p role="alert" className="rounded-2xl border border-line p-4">{error} <button className="font-bold underline" onClick={()=>setRevision(n=>n+1)}>Retry</button></p>:!data?<p role="status">Loading your real match history…</p>:null}
    <ProfileView {...demoProps} account={account} history={history} matches={matches} achievements={data?.awards??[]} strengths={[]} />
    <div className="flex flex-wrap gap-3">
      {data?.matches.nextCursor?<button disabled={busy} onClick={()=>void more("matches")} className="rounded-full border-2 border-ink px-4 py-2 font-bold">Load more matches</button>:null}
      {data?.ratings.nextCursor?<button disabled={busy} onClick={()=>void more("ratings")} className="rounded-full border-2 border-ink px-4 py-2 font-bold">Load earlier ratings</button>:null}
    </div>
  </div>;
}
