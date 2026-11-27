"use client";
import { useEffect,useRef,useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Leaderboard,type SortKey,type TierFilter } from "./Leaderboard";
import type { RankingsDTO } from "@/lib/validation/competition";
export function LiveLeaderboard(){
  const session=authClient.useSession(),owner=session.data?.user.id??"public";
  const [query,setQuery]=useState(""),[tier,setTier]=useState<TierFilter>("all"),[sort,setSort]=useState<SortKey>("rating");
  const [data,setData]=useState<{key:string;page:RankingsDTO}|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const generation=useRef(0);
  const key=JSON.stringify([owner,query,tier,sort]);
  const page=data?.key===key?data.page:null;
  function url(cursor?:string){const p=new URLSearchParams({q:query,tier,sort,limit:"20"});if(cursor)p.set("cursor",cursor);return "/api/v1/rankings?"+p;}
  useEffect(()=>{
    const version=++generation.current,controller=new AbortController();
    const p=new URLSearchParams({q:query,tier,sort,limit:"20"});
    const timer=setTimeout(()=>{
      setBusy(true);
      void fetch("/api/v1/rankings?"+p,{cache:"no-store",signal:controller.signal}).then(async r=>{
        if(!r.ok)throw new Error("Could not load rankings.");
        return r.json() as Promise<RankingsDTO>;
      }).then(result=>{if(version===generation.current){setData({key,page:result});setError("");}})
        .catch((e:unknown)=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Rankings unavailable.");})
        .finally(()=>{if(version===generation.current)setBusy(false);});
    },200);
    return()=>{clearTimeout(timer);controller.abort();};
  },[key,query,tier,sort]);
  async function more(){
    if(!page?.nextCursor||busy)return;
    const version=generation.current;setBusy(true);
    try{const r=await fetch(url(page.nextCursor),{cache:"no-store"});if(!r.ok)throw new Error("Could not load more rankings.");
      const next=await r.json() as RankingsDTO;
      if(version===generation.current)setData(old=>old?.key===key?{key,page:{...next,items:[...old.page.items,...next.items]}}:old);
    }catch(e){setError(e instanceof Error?e.message:"Rankings unavailable.");}finally{if(version===generation.current)setBusy(false);}
  }
  return <Leaderboard entries={page?.items??[]} remote={{query,tier,sort,total:page?.total??0,loading:busy||!page,error,more:!!page?.nextCursor,
    onQuery:setQuery,onTier:setTier,onSort:setSort,loadMore:()=>void more()}} />;
}
