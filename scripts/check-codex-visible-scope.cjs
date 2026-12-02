'use strict';
// Read-only Codex accounting audit. It writes only aggregate counts, never a
// conversation transcript, credentials, or a second copy of usage/cache records.
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {readCodexScope}=require('../src/codex-scope.cjs');
const {createMonitor}=require('../src/monitor.cjs');
async function main(){const args=process.argv.slice(2),arg=name=>{const index=args.indexOf(name);return index<0?null:args[index+1];},home=path.resolve(arg('--codex-home')||process.env.CODEX_HOME||path.join(os.homedir(),'.codex')),scope=readCodexScope(home),counts={},included=[];
 for(const row of scope.rows){const reason=scope.reason({...row,agent:'Codex'});counts[reason||'included']=(counts[reason||'included']||0)+1;if(!reason)included.push(row);}
 let bytes=0,existing=0;for(const row of included)try{bytes+=(await fs.stat(row.rollout_path)).size;existing++;}catch{}
 const report={checkedAt:new Date().toISOString(),projectSource:scope.projectCatalog.source,projects:scope.projectCatalog.projects.map(project=>({name:project.name,rootCount:project.roots.length})),indexed:scope.indexed,indexWarning:scope.indexWarning,threads:scope.rows.length,eligibility:counts,eligibleExistingFiles:existing,eligibleMissingFiles:included.length-existing,eligibleBytes:bytes};
 if(!args.includes('--metadata-only')){const monitor=createMonitor({codexHome:home,claudeHome:path.join(home,'__scope_audit_no_claude__')});try{const value=await monitor.refresh();report.snapshot={sessions:value.sessions.length,mainConversations:value.sessions.filter(s=>!s.isSubagent).length,subagents:value.sessions.filter(s=>s.isSubagent).length,archived:value.sessions.filter(s=>s.archived).length,historyComplete:value.diagnostics.historyComplete,partial:value.diagnostics.partial,missingIndexedLogs:value.diagnostics.unavailableIndexedLogs,missingMainConversations:value.diagnostics.unavailableConversations,bytesRead:value.diagnostics.bytesRead,errors:value.diagnostics.errors};report.invariants={noArchived:value.sessions.every(s=>!s.archived),allCodex:value.sessions.every(s=>s.agent==='Codex'),allSessionsInScope:value.sessions.every(s=>!scope.reason(s))};}finally{monitor.stop();}}
 const output=arg('--output');if(output){const file=path.resolve(output);await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify(report,null,2)+'\n');}
 process.stdout.write(JSON.stringify(report,null,2)+'\n');if(report.invariants&&Object.values(report.invariants).some(value=>!value))process.exitCode=1;
}
main().catch(error=>{process.stderr.write(String(error.stack||error)+'\n');process.exitCode=1;});
