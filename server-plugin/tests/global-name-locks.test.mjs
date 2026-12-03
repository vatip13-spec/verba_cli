import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine as verba } from '../engines/verba.mjs';
import { createEngine as deep } from '../engines/verba-deep.mjs';
for (const [name, create] of [['verba', verba], ['deep', deep]]) for (const cli of [false,true]) {
 test(`${name}: server applies merged names and character overrides (CLI=${cli})`, async () => {
  // Browser snapshots already merge global rows with character precedence.
  const names=[{source:'dana',target:'데이나'},{source:'Hongjin',target:'홍진'}];
  let calls=0;
  const engine=create({settings:{codexCliEnabled:cli,translationEngine:cli?'google-free':'ai',profileId:cli?'':'A',activeProfileSlot:'A',autoProfileFallback:false,serverRetryLimit:1,aiPostReview:{}},profiles:{A:{}},nameLocks:names,character:{},context:{}},async(_id,messages)=>{
   calls++;
   const prompt=messages.map(x=>x.content).join('\n');
   const marker=['\nTARGETS\n','\nSEGMENTS\n','\nTRANSLATION TARGETS\n'].find(x=>prompt.includes(x));
   assert.ok(marker);
   const rows=JSON.parse(prompt.slice(prompt.lastIndexOf(marker)+marker.length));
   return {content:JSON.stringify({segments:rows.map(x=>({id:x.id,translation:x.text.replace(' waved to ',' → ')}))})};
  });
  const result=await engine.output('Dana waved to Hongjin.',{});
  assert.equal(result.translation,'데이나 → 홍진.');
  assert.equal(calls,1);
 });
}
