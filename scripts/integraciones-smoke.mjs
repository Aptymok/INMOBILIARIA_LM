import assert from 'node:assert/strict';
const base=process.env.LM_TEST_BASE||'http://127.0.0.1:3000';
const basic='Basic '+Buffer.from(process.env.ADMIN_USER+':'+process.env.ADMIN_PASSWORD).toString('base64');
const denied=await fetch(base+'/api/integraciones');assert.equal(denied.status,401);
const forged=await fetch(base+'/api/integraciones',{headers:{'x-lm-actor':'forged','x-lm-role':'director'}});assert.equal(forged.status,401);
const response=await fetch(base+'/api/integraciones',{headers:{Authorization:basic}});assert.equal(response.status,200,await response.clone().text());
const d=await response.json();
assert.ok(Array.isArray(d.privacy.fields)&&Array.isArray(d.whatsapp.fields));
assert.equal(d.whatsapp.providerVerified,false);
assert.equal(d.email.providerConnected,false);assert.equal(d.social.providerConnected,false);
assert.equal(d.metaBusinessAgent.connectedToLM,false);assert.equal(d.metaBusinessAgent.externalAgentState,'NO_VERIFICADO');
for(const v of [process.env.ADMIN_PASSWORD,process.env.LM_WHATSAPP_TOKEN,process.env.LM_WHATSAPP_APP_SECRET,process.env.LM_WHATSAPP_VERIFY_TOKEN].filter(Boolean))assert.ok(!JSON.stringify(d).includes(v));
if(!process.env.LM_WHATSAPP_TOKEN){assert.equal(d.whatsapp.configured,false);assert.equal(d.whatsapp.enabled,false);assert.equal(d.whatsapp.sendEnabled,false)}
if(process.env.LM_PRIVACY_APPROVED!=='1')assert.equal(d.privacy.intakeEnabled,false);
const page=await fetch(base+'/integraciones',{headers:{Authorization:basic}});assert.equal(page.status,200,await page.clone().text());assert.equal(page.headers.get('x-robots-tag'),'noindex, nofollow');assert.ok((await page.text()).includes('Integraciones y autorización'));
assert.ok((await (await fetch(base+'/robots.txt')).text()).includes('/integraciones'));
console.log('OK: integración privada, estado veraz, sin secretos, sin falsa verificación de proveedores y navegación no indexable.');
