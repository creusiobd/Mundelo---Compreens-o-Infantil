import fs from 'node:fs';
const state=v=>v==='success'?'PASS':v==='failure'?'FAIL':v==='cancelled'?'BLOCKED':'NOT_EXECUTED';
const report={issue:88,sha:process.env.ONB_HEAD_SHA,
 results:{localSecurityAdvisors:state(process.env.ONB_STAGING_ADVISORS),localAuthHookAndRLS:state(process.env.ONB_STAGING_BACKEND),compiledHTTPSConfig:state(process.env.ONB_STAGING_BUILD),virtualFrontend:state(process.env.ONB_STAGING_VIRTUAL),
 liveRenderDeploy:'NOT_EXECUTED',liveSMTP:'NOT_EXECUTED',liveHTTPS:'NOT_EXECUTED',humanScreenReader:'NOT_EXECUTED'},
 scope:'Local disposable provider and virtual browser transport; no hosted Supabase/Render/Mailtrap calls.',
 decision:'Preparation only; no final homologation or real child data authorization.'};
fs.mkdirSync('artifacts',{recursive:true});fs.writeFileSync('artifacts/onb-staging-readiness.json',JSON.stringify(report,null,2)+'\n');
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
 '# ONB-005 staging readiness\n\n'+Object.entries(report.results).map(([k,v])=>'- '+k+': '+v).join('\n')+'\n\n'+report.scope+'\n');
console.log('Sanitized staging readiness report written; external execution not inferred.');
