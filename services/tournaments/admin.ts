import { parseArgs } from "node:util";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createScheduledTournament,rescheduleTournament,cancelTournament,retryTournament } from "../../src/server/services/admin-tournaments";
import { tournamentCreateSchema } from "../../src/lib/validation/tournament";
import { ApiError } from "../../src/server/api/errors";
import { prisma } from "../../src/server/db/client";
async function main(){
 const args=parseArgs({allowPositionals:true,strict:true,options:{
  "approved-local-admin":{type:"boolean"},id:{type:"string"},name:{type:"string"},difficulty:{type:"string"},
  "starts-at":{type:"string"},reason:{type:"string"}}});
 if(!args.values["approved-local-admin"])throw new Error("Local approval flag required");
 const [command,...rest]=args.positionals;if(rest.length)throw new Error("Unexpected arguments");
 if(command==="create"){
  const input=tournamentCreateSchema.parse({id:args.values.id??randomUUID(),name:args.values.name,difficulty:args.values.difficulty,startsAt:args.values["starts-at"]});
  console.log(JSON.stringify(await createScheduledTournament(input)));
 }else{
  const id=z.uuid().parse(args.values.id);
  if(command==="reschedule")await rescheduleTournament(id,z.iso.datetime({offset:true}).parse(args.values["starts-at"]));
  else if(command==="cancel")await cancelTournament(id,z.string().trim().min(1).max(160).parse(args.values.reason));
  else if(command==="retry")await retryTournament(id);
  else throw new Error("Use create, reschedule, cancel or retry");
  console.log(JSON.stringify({id,action:command}));
 }
}
main().catch(e=>{console.error(e instanceof ApiError?e.message:"[tournaments] invalid command or operation failed; private details withheld");process.exitCode=1;})
 .finally(()=>prisma.$disconnect());
