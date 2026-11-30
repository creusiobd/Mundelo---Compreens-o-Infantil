import fs from 'node:fs';
const state=value=>value==='success'?'PASS':value==='failure'?'FAIL':value==='cancelled'?'BLOCKED':'NOT_EXECUTED';
const report={
 issue:88,sha:process.env.ONB_HEAD_SHA,scope:'production assets served on loopback; disposable synthetic Auth',
 results:{artifactBoundary:state(process.env.ONB_BUILD_OUTCOME),builtJourneys:state(process.env.ONB_POSITIVE_OUTCOME),missingConfiguration:state(process.env.ONB_MISSING_OUTCOME),
 hostedHTTPS:'NOT_EXECUTED',humanScreenReader:'NOT_EXECUTED',humanVisualReview:'NOT_EXECUTED',realProductCompletionRate:'NOT_EXECUTED'},
 decision:'Final homologation pending HTTPS and human protocol; real child data NO-GO',
 evidence:'Synthetic scripted completion, explicit refusal and recovery cancellation only; no product analytics or telemetry',
};
fs.mkdirSync('artifacts',{recursive:true});fs.writeFileSync('artifacts/onb-built-summary.json',JSON.stringify(report,null,2)+'\n');
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
 '# ONB-005 — delimited build acceptance\n\n'+Object.entries(report.results).map(([k,v])=>'- '+k+': '+v).join('\n')+'\n\n'+report.decision+'\n');
console.log('Sanitized ONB-005 summary written; hosted/human tests not inferred.');
