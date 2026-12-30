// Local response fixtures only; no requests to Meta and no credentials read.
import assert from 'node:assert/strict';
import {verifyMetaAccount} from '../lib/whatsapp-account-probe.ts';
const config={token:'fixture-only',phoneId:'123456789',waba:'987654321',version:'v27.0'};
const record={id:config.phoneId,display_phone_number:'+52 CI synthetic',verified_name:'CI'};
let called=[];
const transport=(responses)=>async (url,init)=>{called.push(String(url));assert.equal(init.method,undefined);assert.equal(init.redirect,'error');assert.equal(init.headers.Authorization,'Bearer fixture-only');assert.ok(String(url).startsWith('https://graph.facebook.com/v27.0/'));return new Response(JSON.stringify(responses.shift()),{status:200})};
let result=await verifyMetaAccount(config,transport([record,{data:[{id:config.phoneId}]}]));assert.equal(result.verified,true);assert.equal(result.membershipVerified,true);assert.equal(called.length,2);
called=[];result=await verifyMetaAccount(config,transport([record,{data:[{id:'999999999'}]}]));assert.equal(result.verified,false);assert.equal(result.phoneVerified,true);assert.equal(result.membershipVerified,false);
called=[];result=await verifyMetaAccount(config,transport([record,{data:[{id:'999999999'}],paging:{next:'https://example.invalid/secret',cursors:{after:'CI next'}}},{data:[{id:config.phoneId}]}]));assert.equal(result.verified,true);assert.ok(called[2].includes('after=CI+next'));assert.equal(called.length,3);
called=[];result=await verifyMetaAccount(config,transport([record,{error:{message:'permission denied'}}]));assert.equal(result.verified,false);assert.equal(result.phoneVerified,true);assert.equal(result.membershipVerified,false);
called=[];result=await verifyMetaAccount(config,transport([{id:'wrong'}]));assert.equal(result.verified,false);assert.equal(called.length,1);
console.log('OK WhatsApp readiness: exact number + WABA membership required; pagination restricted to Graph; fails closed on permissions/mismatch; no external calls.');
