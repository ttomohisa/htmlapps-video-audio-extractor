'use strict';
// Run against the official generated files in the unprivileged PR build job.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const buildSelector = "#helpDialog .build-details";
const disclosureSelector = buildSelector;


async function prepareApp(page,width,label){
 assert.equal(await page.locator('.mobile-tabs').count(),0,label+': the workflow is a single page');
 assert.equal(await page.locator('#audioPanel').isVisible(),false,label+': no track picker before inspection');
 assert.equal(await page.locator('#formatPanel').isVisible(),false,label+': no output controls before inspection');
 assert.equal(await page.evaluate(()=>matchMedia('(pointer:coarse)').matches),width<=560,label+': simulate touch-pointer behavior on mobile widths');
}
async function openDetails(page,id){
 const details=page.locator('#'+id);
 if(!await details.evaluate(el=>el.open))await details.locator('summary').click();
}

async function loadSingleTrack(page){
 await page.locator('#fileInput').setInputFiles(path.join(__dirname,'../tests/fixtures/tone.webm'));
 await page.waitForFunction(()=>!document.querySelector('#extractButton').disabled,null,{timeout:60000});
 assert.equal(await page.locator('#sourceCard #singleTrackNote').isVisible(),true,'one audio track is identified with the source');
 assert.equal(await page.locator('#audioPanel').isVisible(),false,'one audio track needs no selection panel');
 assert.equal(await page.locator('#formatPanel').isVisible(),true);
 for(const id of ['editDetails','qualityDetails']){
   assert.equal(await page.locator('#'+id).evaluate(el=>el.tagName==='DETAILS'&&!el.open),true,id+' starts collapsed');
 }
}

async function cancelFirstInspection(page) {
  // Keep the first two gzip inputs open until the user cancels. The next
  // selection must initialize normally without waiting for these streams.
  await page.evaluate(() => {
    const original = Blob.prototype.stream;
    window.cancelledInputs = 0;
    let opened = 0;
    Blob.prototype.stream = function() {
      if (++opened === 2) Blob.prototype.stream = original;
      return new ReadableStream({cancel() { window.cancelledInputs++; }});
    };
  });
  await page.locator('#fileInput').setInputFiles(path.join(__dirname,'../tests/fixtures/tone.webm'));
  const cancel = page.locator('#cancelInspection');
  const box = await cancel.boundingBox();
  assert.ok(box && box.width>=44 && box.height>=44 && box.x+box.width<=page.viewportSize().width,'inspection Cancel fits');
  if (page.viewportSize().width <= 560) await cancel.tap();
  else await cancel.press('Enter');
  await page.waitForFunction(() => window.cancelledInputs === 2, null, {timeout:5000});
  assert.equal(await page.locator('#chooseButton').evaluate(el => document.activeElement === el),true);
  for (const id of ['inspectStatus','sourceCard','sourceError','actionDock']) {
    assert.equal(await page.locator('#'+id).isVisible(),false,'no stale inspection: '+id);
  }
}

async function checkTouchHandles(page,label){
 const protocol=await page.context().newCDPSession(page);
 try{
   for(const [edge,direction,other] of [['Start',-1,'End'],['End',1,'Start']]){
     await page.locator('#trimStart').fill('0.700');
     await page.locator('#trimEnd').fill('0.710');
     await page.locator('#wavePlot').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
     // Let the compositor apply the scroll and new handle positions before CDP hit-testing.
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     const handle=page.locator('#wave'+edge+'Handle');
     const hit=await handle.evaluate(el=>{
       const rect=el.getBoundingClientRect();
       const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
       return {id:document.elementFromPoint(x,y)?.closest('[role="slider"]')?.id,x,y,width:rect.width,height:rect.height,
         plotWidth:document.querySelector('#wavePlot').getBoundingClientRect().width};
     });
     assert.equal(hit.id,'wave'+edge+'Handle',label+' '+edge+' has its own touch target for a 10 ms range');
     assert.ok(hit.width>=44&&hit.height>=44,label+' '+edge+' touch target is at least 44px on both axes');
     const value=()=>handle.getAttribute('aria-valuenow').then(Number);
     const before=await value(),otherValue=await page.locator('#trim'+other).inputValue();
     await protocol.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:hit.x,y:hit.y}]});
     try {
       for(const distance of [.04,.07,.10]){
         await protocol.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:hit.x+direction*hit.plotWidth*distance,y:hit.y}]});
       }
       await page.waitForFunction(({id,before,direction})=>direction*(Number(document.getElementById(id).getAttribute('aria-valuenow'))-before)>.02,
         {id:hit.id,before,direction},{timeout:3000});
     } finally {
       await protocol.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
     }
     assert.ok(direction*((await value())-before)>.02,label+' touch drag kept the new '+edge+' boundary');
     assert.equal(await page.locator('#trim'+other).inputValue(),otherValue,label+' the opposite boundary stayed fixed');
   }
 }finally{await protocol.detach();}
}

async function verifyWorkspace(page,label){
 await loadSingleTrack(page);
 const extract=page.locator('#actionDock #extractButton');
 const buttons=page.locator('.format-choice');
 assert.deepEqual((await buttons.evaluateAll(els=>els.map(el=>el.dataset.mode))).sort(),['copy','m4a','mp3','wav']);
 for(const mode of ['wav','m4a','copy','mp3']){
   const choice=page.locator('.format-choice[data-mode="'+mode+'"]');
   // Playwright may scroll the target into view. Measure from pointerdown so
   // the comparison includes only the app's response to choosing the format.
   await choice.evaluate(el=>el.addEventListener('pointerdown',()=>{
     const rect=document.querySelector('#extractButton').getBoundingClientRect();
     window.formatBefore={x:rect.x,y:rect.y,width:rect.width,height:rect.height,scrollY};
   },{once:true}));
   await choice.click();
   assert.equal(await choice.locator('input').isChecked(),true,label+' selected '+mode);
   const place=await extract.evaluate(el=>{
     const rect=el.getBoundingClientRect();
     return {before:window.formatBefore,after:{x:rect.x,y:rect.y,width:rect.width,height:rect.height,scrollY}};
   });
   for(const key of ['x','y','width','height','scrollY']){
     assert.ok(Math.abs(place.after[key]-place.before[key])<=2,label+' stable '+key+' after choosing '+mode+': '+JSON.stringify(place));
   }
 }
 const slotBeforeRange=await extract.boundingBox();
 await openDetails(page,'editDetails');
 assert.equal(await page.locator('#trimFull').isChecked(),true,label+' whole track is initially selected');
 await page.locator('#trimRange').check();
 await page.locator('#waveReady').waitFor({state:'visible'});
 const viewport=page.viewportSize();
 if(viewport.width>=1280 && viewport.height>=900){
   const dock=await page.locator('#actionDock').boundingBox();
   for(const id of ['trimStart','trimEnd','waveMarkStart','waveMarkEnd']){
     const box=await page.locator('#'+id).boundingBox();
     assert.ok(box && box.y+box.height<=dock.y,label+' '+id+' fits above the dock on opening');
   }
 }
 if(viewport.width<=560&&viewport.height>=500)await checkTouchHandles(page,label);
 await page.locator('#trimStart').fill('0:00.25');
 await page.locator('#trimEnd').fill('0:00.75');
 assert.equal(await page.locator('#rangeLength').textContent(),'0:00.50',label+' half-second selection');
 const slotInRange=await extract.boundingBox();
 for(const key of ['x','y','width','height']){
   assert.ok(Math.abs(slotInRange[key]-slotBeforeRange[key])<=2,label+' stable '+key+' with the wave editor open');
 }
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' no horizontal overflow');
 const facts=await page.locator('.output-facts').evaluate(group=>{
   const method=group.querySelector('#methodSummary'),size=group.querySelector('#outputEstimate');
   return !!(group.getAttribute('aria-label')&&method?.textContent.trim()&&size?.textContent.trim());
 });
 assert.equal(facts,true,label+' shows the method and estimated size together');
 await extract.evaluate(el=>el.addEventListener('click',()=>{
   const start=el.getBoundingClientRect();
   window.extractionBefore={scrollY,x:start.x,y:start.y};
   const box=document.querySelector('#processingBox');
   const observer=new MutationObserver(()=>{
     if(!box.getClientRects().length)return;
     window.progressDuring={scrollY,inDock:!!box.closest('#actionDock')};
     observer.disconnect();
   });
   observer.observe(document.querySelector('#actionDock'),{attributes:true,subtree:true});
 },{once:true,capture:true}));
 await extract.click();
 const save=page.locator('#actionDock #saveButton');
 await save.waitFor({state:'visible'});
 assert.equal(await page.locator('#resultDuration').textContent(),'0:00.50',label+' saved duration matches the selection');
 const result=await save.evaluate(el=>{
   const rect=el.getBoundingClientRect(),panel=document.querySelector('#resultPanel').getBoundingClientRect();
   const name=document.querySelector('#resultFilename').getBoundingClientRect();
   return {before:window.extractionBefore,during:window.progressDuring,after:{x:rect.x,y:rect.y,scrollY},
     fits:rect.left>=0&&rect.right<=innerWidth+1&&rect.top>=0&&rect.bottom<=innerHeight+1,
     inline:panel.top>=0&&panel.bottom<=rect.top+2&&name.top>=panel.top-1&&name.bottom<=panel.bottom+1};
 });
 assert.ok(result.during?.inDock,label+' progress is visible in the same dock');
 assert.ok(result.fits&&result.inline,label+' result and Save fit together: '+JSON.stringify(result));
 assert.ok(Math.abs(result.before.scrollY-result.during.scrollY)<=2&&Math.abs(result.before.scrollY-result.after.scrollY)<=2,label+' extraction keeps scroll position: '+JSON.stringify(result));
 assert.ok(Math.abs(result.before.x-result.after.x)<=2&&Math.abs(result.before.y-result.after.y)<=2,label+' Save takes the Extract position: '+JSON.stringify(result));
 const previewReachable=await page.locator('#resultPanel').evaluate(panel=>{
   const original=panel.scrollTop;
   panel.scrollTop=panel.scrollHeight;
   const preview=panel.querySelector('#audioPreview').getBoundingClientRect(),clip=panel.getBoundingClientRect();
   panel.scrollTop=original;
   return preview.height>0&&preview.top>=clip.top-1&&preview.bottom<=clip.bottom+1;
 });
 assert.ok(previewReachable,label+' inline result audio is reachable above Save');
 await page.locator('#extractAgainButton').click();
 assert.equal(await extract.isVisible(),true,label+' change settings restores Extract');
 assert.equal(await page.locator('#previousSaveButton').isVisible(),true,label+' completed output can still be saved');
 console.log('PASS single workspace geometry and result '+label);
}

async function verifyLargeTrackNotice(page) {
 // The WebM Info Duration is a float64 measured in milliseconds. Make the
 // short fixture advertise a long track without checking in gigabytes of PCM.
 const bytes=fs.readFileSync(path.join(__dirname,'../tests/fixtures/tone.webm'));
 const offset=bytes.indexOf(Buffer.from([0x44,0x89,0x88]));
 assert.ok(offset>=0 && bytes.readDoubleBE(offset+3)===2008,'fixture has a 2.008 second WebM duration');
 bytes.writeDoubleBE(4*3600*1000,offset+3);
 for(const timestamp of ['00:00:02.000000000','00:00:02.008000000']){
   const tag=bytes.indexOf(timestamp);
   if(tag>=0)bytes.write('04:00:00.000000000',tag,'ascii');
 }
 await page.locator('#fileInput').setInputFiles({name:'four-hours.webm',mimeType:'video/webm',buffer:bytes});
 const close=await page.locator('#confirmClose').boundingBox();
 assert.ok(close && close.width>=44 && close.height>=44,'confirmation Close target');
 await page.locator('#confirmClose').click();
 assert.equal(await page.locator('#previousSaveButton').isVisible(),true,'closing confirmation keeps the result');
 await page.locator('#fileInput').setInputFiles({name:'four-hours.webm',mimeType:'video/webm',buffer:bytes});
 await page.locator('#confirmOk').click();
 await page.locator('#editAvailability').waitFor({state:'visible'});
 assert.equal(await page.locator('#editDetails').evaluate(el=>el.open),false,'capacity information is visible before opening edits');
 assert.ok((await page.locator('#editAvailability').innerText()).includes('128'),'shows the mobile editing memory limit');
 assert.equal(await page.locator('#extractButton').isEnabled(),true,'ordinary extraction remains available');
}

async function smoke(page,results,file){
 await loadSingleTrack(page);
 assert.equal(await page.locator('.page-intro').isVisible(),false,'mobile intro disappears entirely after choosing video');
 await page.locator('#outputFilename').fill('mobile-help-audio');await page.locator('#extractButton').click();await page.locator('#saveButton').waitFor({state:'visible'});
 const pending=page.waitForEvent('download');await page.locator('#saveButton').click();const download=await pending;assert.equal(download.suggestedFilename(),'mobile-help-audio.opus');const target=path.join(results,file.includes('self-extract')?'synthetic-loader.opus':'synthetic-readable.opus');await download.saveAs(target);const bytes=fs.readFileSync(target);assert.ok(bytes.length>100);assert.equal(bytes.subarray(0,4).toString(),'OggS');
 const duration=await page.evaluate(async encoded=>{const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));const context=new AudioContext();try{return(await context.decodeAudioData(bytes.buffer)).duration;}finally{await context.close();}},bytes.toString('base64'));assert.ok(duration>0&&duration<5);
 // The existing embedded core decodes the audio to PCM WAV. Browser-local
 // trimming and peak normalization then operate without any external requests.
 await page.locator('#outputFilename').fill('next-version');
 assert.equal(await page.locator('#extractButton').isVisible(),true,'changing next output filename restores Extract');
 const previousPending=page.waitForEvent('download');
 await page.locator('#previousSaveButton').click();
 const previous=await previousPending;
 assert.equal(previous.suggestedFilename(),'mobile-help-audio.opus','previous output retains its captured filename');
 const previousPath=path.join(results,'previous-'+path.basename(target));
 await previous.saveAs(previousPath);
 assert.ok(fs.readFileSync(previousPath).equals(bytes),'previous output still contains the same completed audio');
 await openDetails(page,'editDetails');
 const initialEnd=await page.locator('#trimEnd').inputValue();
 assert.match(initialEnd,/^\d+:\d\d(?:\.\d+)?$/,'end time is pre-filled from the selected audio duration');
 assert.equal(await page.locator('#trimHint').count(),0,'redundant time format note removed');
 assert.equal(await page.locator('[data-i18n="waveHint"]').count(),0,'redundant waveform gesture note removed');
 await page.locator('#trimRange').check();
 assert.equal(await page.locator('#waveLoadButton').isVisible(),false,'waveform starts automatically without a Show waveform button');
 await page.waitForFunction(()=>{const ready=document.querySelector('#waveReady');const canvas=document.querySelector('#waveCanvas');return ready&&!ready.hidden&&canvas.width>0;},null,{timeout:60000});
 assert.equal(await page.locator('#waveLoadButton').isVisible(),false,'retry button hidden when waveform is ready');
 await page.waitForFunction(()=>Number.isFinite(document.querySelector('#waveAudio').duration));
 const decodedEnd=await page.evaluate(()=>({end:document.querySelector('#trimEnd').value.split(':').map(Number).reduce((total,n)=>total*60+n,0),actual:document.querySelector('#waveAudio').duration}));
 assert.ok(Math.abs(decodedEnd.end-decodedEnd.actual)<.03,'default end matches decoded audio duration: '+JSON.stringify(decodedEnd));
 const wavCanvas=await page.locator('#waveCanvas').evaluate(el=>{const pixels=el.getContext('2d').getImageData(0,0,el.width,el.height).data;return{width:el.width,hasBars:pixels.some((v,i)=>i%4===3&&v>0)};});
 assert.ok(wavCanvas.width>=200&&wavCanvas.hasBars,'actual waveform contains sampled PCM peaks');
 await page.locator('#trimStart').fill('0:00.75');
 await page.locator('#trimEnd').fill('0:00.25');
 assert.equal(await page.locator('#rangeLength').textContent(),'—');
 assert.ok(await page.locator('#editError').isVisible(),'reversed end shows its field error');
 assert.ok(await page.locator('#extractButton').isDisabled(),'invalid range cannot be extracted');
 await page.locator('#rangeReset').click();
 assert.ok(await page.locator('#trimRange').isChecked(),'reset keeps the waveform and range editor open');
 assert.ok(await page.locator('#waveReady').isVisible(),'reset reuses the decoded waveform');
 const readTime=value=>value.split(':').map(Number).reduce((total,n)=>total*60+n,0);
 assert.equal(readTime(await page.locator('#trimStart').inputValue()),0);
 assert.ok(Math.abs(readTime(await page.locator('#trimEnd').inputValue())-decodedEnd.actual)<.011,'reset end matches the decoded track');
 assert.ok(Math.abs(readTime(await page.locator('#rangeLength').textContent())-decodedEnd.actual)<.001,'reset length covers the decoded track');
 assert.ok(await page.locator('#extractButton').isEnabled(),'reset restores a valid full-length selection');
 await page.locator('#wavePlayButton').click();
 await page.waitForFunction(()=>{const a=document.querySelector('#waveAudio');return a&&!a.paused&&a.currentTime>.04;},null,{timeout:12000});
 await page.locator('#waveMarkStart').click();
 assert.notEqual(await page.locator('#trimStart').inputValue(),'0:00','start can be marked while audio plays');
 await page.locator('#wavePlayButton').click();
 assert.equal(await page.locator('#waveAudio').evaluate(a=>a.paused),true,'audio preview can be paused');
 const bounds=await page.locator('#wavePlot').boundingBox();
 if(await page.evaluate(()=>matchMedia('(pointer:coarse)').matches))await page.touchscreen.tap(Math.round(bounds.x+bounds.width*.35),Math.round(bounds.y+60));
 else await page.locator('#wavePlot').click({position:{x:bounds.width*.35,y:60}});
 await page.locator('#waveMarkStart').click();
 assert.ok(await page.locator('#trimStart').inputValue()!=='0:00','set start from selected playback position');
 await page.locator('#waveEndHandle').press('ArrowLeft');
 assert.ok(await page.locator('#trimEnd').inputValue()!=='','end marker supports keyboard adjustments');
 const knob=await page.locator('#waveStartHandle').boundingBox();
 await page.mouse.move(knob.x+knob.width/2,knob.y+knob.height/2);
 await page.mouse.down();
 await page.mouse.move(bounds.x+bounds.width*.2,bounds.y+bounds.height/2,{steps:8});
 await page.mouse.up();
 const selectedStart=await page.locator('#trimStart').inputValue();
 assert.ok(selectedStart!=='0:00'&&selectedStart!=='','start handle can be pointer dragged');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'waveform controls do not cause horizontal scroll');
 await page.locator('#trimStart').fill('0:00.2');
 await page.locator('#trimEnd').fill('0:00.7');
 await page.locator('#gainMode').selectOption('normalize');
 assert.equal(await page.locator('.format-choice[data-mode="copy"] input').isDisabled(),true,'copy is unavailable for edited audio');
 assert.equal(await page.locator('.format-choice[data-mode="mp3"] input').isEnabled(),true,'MP3 is available with edits');
 assert.equal(await page.locator('.format-choice[data-mode="wav"] input').isChecked(),true,'edit visibly chooses WAV');
 assert.equal(await page.locator('#editNote').isVisible(),true,'edited output formats are explained');
 assert.equal(await page.locator('#editError').isVisible(),false,'valid time range');
 await page.locator('#outputFilename').fill('time-and-volume');
 await page.locator('#extractButton').click();
 await page.waitForFunction(()=>!document.querySelector('#saveButton').disabled&&document.querySelector('#resultFormat')?.textContent==='WAV',null,{timeout:60000});
 const editedDuration=await page.locator('#resultDuration').textContent();
 assert.match(editedDuration,/0:00|0:01/);
 const pendingEdited=page.waitForEvent('download');
 await page.locator('#saveButton').click();
 const editedDownload=await pendingEdited;
 assert.equal(editedDownload.suggestedFilename(),'time-and-volume.wav');
 const editedPath=path.join(results,file.includes('self-extract')?'edited-self-extract.wav':'edited-readable.wav');
 await editedDownload.saveAs(editedPath);
 const editedBytes=fs.readFileSync(editedPath);
 assert.equal(editedBytes.toString('ascii',0,4),'RIFF','valid PCM container');
 assert.equal(editedBytes.toString('ascii',8,12),'WAVE','valid WAV header');
 const editedSeconds=await page.evaluate(async encoded=>{
   const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
   const ctx=new AudioContext();
   try{return(await ctx.decodeAudioData(bytes.buffer)).duration;}finally{await ctx.close()}
 },editedBytes.toString('base64'));
 assert.ok(editedSeconds>=.4&&editedSeconds<=.6,'range length near 0.5 sec');
 assert.equal(await page.locator('#progressTrack').evaluate(el=>el.classList.contains('indeterminate')),false,'cached WAV editing uses determinate progress');
 for (const edited of [true,false]) {
   if (!edited) {
     await page.locator('#trimFull').check();
     await page.locator('#gainMode').selectOption('none');
   }
   for (const format of ['mp3','m4a']) {
     const basename=(edited?'clip.1-':'convert-')+format;
     const choice=page.locator('.format-choice[data-mode="'+format+'"]');
     assert.equal(await choice.locator('input').isEnabled(),true,basename+': format available');
     await choice.click();
     assert.equal(await choice.locator('input').isChecked(),true,format+': selected');
     if (edited && format==='mp3') {
       await openDetails(page,'qualityDetails');
       await page.locator('#mp3Channels').selectOption('1');
       await page.locator('#mp3Bitrate').selectOption('128');
       const smaller=await page.locator('#outputEstimate').textContent();
       await page.locator('#mp3Bitrate').selectOption('256');
       assert.notEqual(await page.locator('#outputEstimate').textContent(),smaller,'edited bitrate updates size estimate');
     }
     await page.locator('#outputFilename').fill(basename);
     await page.locator('#extractButton').click();
     await page.waitForFunction(mode=>document.querySelector('#resultFormat')?.textContent===mode.toUpperCase()&&!document.querySelector('#saveButton').disabled,format,{timeout:60000});
     const pendingConversion=page.waitForEvent('download');
     await page.locator('#saveButton').click();
     const converted=await pendingConversion;
     assert.equal(converted.suggestedFilename(),basename+'.'+format);
     const destination=path.join(results,basename+(file.includes('self-extract')?'-self':'-readable')+'.'+format);
     await converted.saveAs(destination);
     const content=fs.readFileSync(destination);
     assert.ok(content.length>200,format+': actual encoded output');
     if(format==='m4a')assert.equal(content.toString('ascii',4,8),'ftyp','M4A is ISO BMFF');
     const decoded=await page.evaluate(async encoded=>{
       const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
       const ctx=new AudioContext();
       try {
         const audio=await ctx.decodeAudioData(bytes.buffer);
         return {seconds:audio.duration,channels:audio.numberOfChannels};
       } finally {await ctx.close();}
     },content.toString('base64'));
     const {seconds}=decoded;
     assert.equal(await page.locator('#resultFilename').textContent(),basename+'.'+format);
     if (edited) assert.match(await page.locator('#resultRange').textContent(),/0:00\.20.*0:00\.70/);
     if (edited && format==='mp3') assert.equal(decoded.channels,1,'edited MP3 channel selection');
     if (edited) assert.ok(Math.abs(seconds-.5)<.002,basename+': decoded clip duration '+seconds);
     else assert.ok(Math.abs(seconds-duration)<.1,basename+': full track duration '+seconds);
     console.log('PASS '+basename+' '+seconds.toFixed(3)+' seconds '+file);
   }
 }

 console.log('PASS generated Opus + WAV time trim and peak normalize '+file);
 console.log('PASS local VP8/Opus fixture to named downloads and browser audio decode '+file);
}

// Check rendered geometry, including clipping by an ancestor (isVisible alone misses it).
async function auditHeader(page, label) {
  assert.equal(await page.locator('header #versionBadge').count(), 0, label);
  const brand = page.locator('header #brandName');
  assert.equal(await brand.isVisible(), true, label);
  const clipped = await brand.evaluate(el => {
    const r = el.getBoundingClientRect(), problems = [];
    if (r.width <= 0 || r.height <= 0 || r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) problems.push('outside viewport');
    if (el.scrollWidth > el.clientWidth + 1) problems.push('app name clipped');
    for (let p = el.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p), b = p.getBoundingClientRect();
      if (/hidden|clip|auto|scroll/.test(s.overflowX) && (r.left < b.left - 1 || r.right > b.right + 1)) problems.push('ancestor clips x: ' + p.className);
      if (/hidden|clip|auto|scroll/.test(s.overflowY) && (r.top < b.top - 1 || r.bottom > b.bottom + 1)) problems.push('ancestor clips y: ' + p.className);
    }
    return problems;
  });
  assert.deepEqual(clipped, [], label + ': complete app name remains readable');
  const help = page.locator('#helpButton svg');
  assert.equal(await help.isVisible(), true, label + ': Help icon visible');
  assert.ok(await help.evaluate(svg => {
    const paths = [...svg.querySelectorAll('path')], shape = paths.map(p => p.getAttribute('d')).join(' ');
    return /[aAcC]/.test(shape) && paths.some(p => /[hH]\.01/.test(p.getAttribute('d')) && getComputedStyle(p).strokeLinecap === 'round') && svg.getBBox().width > 0;
  }), label + ': question-mark curve and painted dot, not information icon');
  const shield = page.locator('.local-badge svg');
  if (await shield.count()) {
    assert.ok(await shield.evaluate(svg => [...svg.querySelectorAll('path')].some(p => /^M12 3 5 6/.test(p.getAttribute('d')))), label + ': local-processing shield');
  }
}

async function main() {
  const results = path.resolve(__dirname, '..', 'test-results', 'mobile-help');
  fs.mkdirSync(results, { recursive: true });
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for (const file of ['dist/index.html', 'dist/index.self-extract.html', 'video-audio-extractor.html']) {
      for (const language of ['ja', 'en']) {
        for (const [width, height] of [[1360, 900], [1280, 900], [561, 568], [560, 568], [360, 640], [390,844], [320, 568], [393, 252]]) {
          const context = await browser.newContext({ viewport: { width, height }, locale: language, reducedMotion: 'reduce', hasTouch: width <= 560, isMobile: width <= 560 });
          const page = await context.newPage();
          const errors = [], requests = [];
          page.on('pageerror', error => errors.push(error.message));
          page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
          page.on('request', request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
          const label = `${file} ${language} ${width}x${height}`;
          try {
            await page.goto(pathToFileURL(path.resolve(__dirname, '..', file)).href);
            await page.locator('#helpButton').waitFor();
            if (await page.locator('html').getAttribute('lang') !== language) await page.locator('#languageButton').click();
            await page.locator('#languageButton').click();await page.locator('#languageButton').click();
            assert.equal(await page.locator('html').getAttribute('lang'),language,label+': repeated language toggles');
            for(const id of ["buildVersion", "builtAt", "coreVersion", "lameVersion", "appLicenseText"]){assert.equal(await page.locator('#'+id).count(),1,label+': unique metadata after toggles');assert.ok(!['','—','-'].includes((await page.locator('#'+id).textContent()).trim()),label+': populated metadata after toggles');}
            assert.equal(await page.locator('[data-i18n="localBadge"]').textContent(), language === 'en' ? 'Fully local processing' : '完全ローカル処理', label);
            assert.equal(await page.locator('.local-badge').isVisible(),width>820,label+': fully local label only shown on desktop');
            assert.equal(await page.locator('.page-intro p').isVisible(),true,label+': initial description visible before choosing a video');
            assert.equal(await page.locator('main').evaluate(el=>getComputedStyle(el).paddingTop),'8px',label+': balanced eight-pixel space above intro');
            assert.ok(await page.evaluate(()=>{const gap=document.querySelector('.page-intro p').getBoundingClientRect().top-document.querySelector('.app-header').getBoundingClientRect().bottom;return gap>=8&&gap<=16}),label+': balanced intro space below header');
            assert.equal(await page.locator('#trimHint').count(),0,label+': no time-format hint');
            assert.equal(await page.locator('[data-i18n="waveHint"]').count(),0,label+': no redundant waveform hint');
            if (width <= 560) {
              const heroSpacing = await page.evaluate(() => {
                const header = document.querySelector('.app-header').getBoundingClientRect();
                const paragraph = document.querySelector('.page-intro p').getBoundingClientRect();
                const panel = document.querySelector('#videoPanel').getBoundingClientRect();
                return { top: paragraph.top - header.bottom, bottom: panel.top - paragraph.bottom };
              });
              assert.ok(heroSpacing.top >= 0 && heroSpacing.top <= 16, label + ': intro sits close below header: ' + JSON.stringify(heroSpacing));
              assert.ok(heroSpacing.bottom >= 0 && heroSpacing.bottom <= 16, label + ': intro sits close above first panel: ' + JSON.stringify(heroSpacing));
            }
            assert.equal(await page.locator('.page-intro h1').count(),0,label+': no visible hero title element');
            assert.equal(await page.locator('#useVideoNameButton').count(),0,label+': no unnecessary source-name reset button');
            assert.equal(await page.locator('#filenameHelp').count(),0,label+': no redundant filename helper text');
            assert.equal(await page.locator('main > h1.sr-only').count(),1,label+': retained semantic page heading');
            assert.ok(await page.locator('#videoPanel').evaluate(el=>getComputedStyle(el).boxShadow==='none'&&getComputedStyle(el).borderRadius==='8px'),label+': quiet workflow panel styling');
            assert.equal(await page.locator('#dropZone .drop-icon svg').count(),1,label+': download tray icon');
            assert.ok(await page.locator('#dropZone .drop-icon').evaluate(el=>{const c=getComputedStyle(el);return c.borderTopWidth==='0px'&&c.backgroundColor==='rgba(0, 0, 0, 0)'&&c.boxShadow==='none'}),label+': tray icon has no frame or background');
            assert.ok(await page.locator('#dropZone .drop-icon svg').evaluate(svg=>[...svg.querySelectorAll('path')].some(path=>path.getAttribute('d')==='M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3')),label+': reference tray geometry');
            assert.ok(await page.locator('.local-badge').evaluate(el => {
              const box = el.getBoundingClientRect();
              const range = document.createRange();
              range.selectNodeContents(el.querySelector('[data-i18n="localBadge"]'));
              return box.left >= 0 && box.right <= innerWidth && el.scrollWidth <= el.clientWidth + 1
                && [...range.getClientRects()].every(rect => rect.left >= box.left - 1 && rect.right <= box.right + 1 && rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1);
            }), label + ': badge text fits');
            assert.equal(await page.locator('main #buildVersion').count(), 0, label);
            assert.equal(await page.locator('footer').isVisible(), width > 820, label);
            const version = 'v' + require('../app.config.json').version;
            assert.equal(await page.locator('#footerVersion').textContent(), version, label);
            assert.equal(await page.locator('footer a').getAttribute('href'), 'https://github.com/ttomohisa/htmlapps-video-audio-extractor', label);
            await prepareApp(page, width, label);

            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label + ': page width');

            await auditHeader(page, label);
        if (file === 'dist/index.html' && [320,360,390,1360].includes(width)) await page.screenshot({path:path.join(results, `${language}-${width}-main.png`)});
        await page.locator('#helpButton').click();
        const visibleHelpText = await page.locator('#helpDialog').innerText();
        assert.match(visibleHelpText,/192 kHz.*96 kHz.*48 kHz/,label+': high-rate conversion is explained');
        assert.doesNotMatch(visibleHelpText, /(?:EN\s*\/\s*JA|JA\s*[\/／]\s*EN|ヘッダーのEN|Use EN in the header)/, label + ': redundant language instructions removed');
        assert.doesNotMatch(visibleHelpText, /(?:ヘルプや確認画面は閉じるボタン|dismissing a confirmation keeps existing audio|Dismiss Help or confirmations)/i, label+': redundant modal instructions removed');
        assert.match(visibleHelpText, language === 'ja' ? /音声がない動画からは抽出できません/ : /Videos without audio cannot be extracted/, label+': useful audio limitation retained in supported scope');
        assert.match(visibleHelpText, language === 'ja' ? /プレビューできない形式でも、作成した音声は保存できます/ : /You can still save generated audio if preview is unavailable/, label+': useful download guidance retained in scope');
        const basics=page.locator('#helpDialog .dialog-body > ul > li');
        assert.equal(await basics.count(),3,label+': three concise basic steps');
        for(const item of await basics.all()){assert.ok((await item.innerText()).length<=90,label+': short, readable basic step')}
        assert.match(visibleHelpText, language==='ja'?/ファイル名と区間を確認して[^。]*保存/:/check the filename and range[^.]*save/i,label+': finishing action is clear');

            const body = page.locator('#helpDialog > .dialog-body');
            assert.ok(await body.evaluate(el => el.lastElementChild.contains(document.querySelector('#buildVersion'))), label + ': build is final body child');
            assert.equal(await page.locator(buildSelector).count(), 1, label);
            assert.equal(await page.locator(buildSelector).isVisible(), true, label);
            for (const id of ["buildVersion", "builtAt", "coreVersion", "lameVersion", "appLicenseText"]) assert.equal(await page.locator('#' + id).count(), 1, label);

            const disclosure = page.locator(disclosureSelector);
            const summary = disclosure.locator(':scope > summary');
            assert.match(await summary.innerText(), language === 'ja' ? /アプリ情報/ : /About this app/, label);
            await summary.press('Enter');
            assert.equal(await disclosure.getAttribute('open'), '', label);
            assert.equal(await page.locator('#buildVersion').innerText(), version, label);
            assert.match(await page.locator('#builtAt').innerText(), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC$/, label);
            const fullLicense = disclosure.locator('.license-details').first();
            await fullLicense.locator('summary').press('Enter');
            assert.match(await page.locator('#appLicenseText').innerText(), /MIT License[\s\S]*Copyright/, label);
            await fullLicense.locator('summary').press('Enter');
            const libraries = disclosure.locator('.license-details').last();
            await libraries.locator('summary').press('Enter');
            assert.match(await page.locator('#coreVersion').innerText(), /Builder v[\d.]+.*LGPL/, label);
            assert.match(await page.locator('#lameVersion').innerText(), /[\d.]+.*LGPL/, label);
            await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
            const finalItem = libraries.locator('a');
            await finalItem.scrollIntoViewIfNeeded();
            const finalBox = await finalItem.boundingBox(), bodyBox = await body.boundingBox();
            console.log('GEOMETRY ' + label + ' ' + JSON.stringify({ finalBox, bodyBox, viewportHeight: height }));
            assert.ok(finalBox && bodyBox && finalBox.y >= 0 && finalBox.y + finalBox.height <= height && finalBox.y >= bodyBox.y - 1 && finalBox.y + finalBox.height <= bodyBox.y + bodyBox.height + 1, label + ': final Help item reachable');
            assert.ok(await body.evaluate(el => el.scrollWidth <= el.clientWidth + 1), label + ': Help width');
            const headerBox = await page.locator('#helpDialog .dialog-head').boundingBox();
            assert.ok(headerBox && headerBox.x >= 0 && headerBox.x + headerBox.width <= width && headerBox.y >= 0 && headerBox.y + headerBox.height <= height, label + ': header visible');
            const closeBox=await page.locator('#closeHelpButton').boundingBox();
            assert.ok(closeBox && closeBox.width>=44 && closeBox.height>=44,label+': Help Close target');
            assert.ok(closeBox && closeBox.x>=0 && closeBox.x+closeBox.width<=width && closeBox.y>=headerBox.y && closeBox.y+closeBox.height<=headerBox.y+headerBox.height+1,label+': Close fits header');
            if (file === 'dist/index.html' && [1360, 320].includes(width)) {
              await page.screenshot({ path: path.join(results, `help-${language}-${width}.png`) });
            }
            const dialogBox = await page.locator('#helpDialog').boundingBox();
            assert.ok(finalBox.y >= dialogBox.y - 1 && finalBox.y + finalBox.height <= dialogBox.y + dialogBox.height + 1, label + ': final item inside dialog');
            assert.ok(dialogBox.y > 1, label + ': top coordinate is genuine backdrop');
            const beforeScroll = await page.evaluate(() => scrollY);
            await page.mouse.move(2, 1);
            await page.mouse.wheel(0, 400);
            await page.waitForTimeout(100);
            assert.equal(await page.evaluate(() => scrollY), beforeScroll, label + ': background locked');
            await page.keyboard.press('Escape');
            assert.equal(await page.locator('#helpDialog').isVisible(), false, label + ': Escape');
            await page.locator('#helpButton').click();
            await page.locator('#closeHelpButton').click();
            assert.equal(await page.locator('#helpDialog').isVisible(), false, label + ': reopen and Close');
            await page.locator('#helpButton').click();
            await page.mouse.click(2, 1);
            assert.equal(await page.locator('#helpDialog').isVisible(), false, label + ': backdrop');
            if(file==='dist/index.html' && [320,1280].includes(width)) await cancelFirstInspection(page);
            if(file==='dist/index.html' && [320,390,393,1280,1360].includes(width)) await verifyWorkspace(page,label);
            if(file==='dist/index.html' && width===390 && language==='en') await verifyLargeTrackNotice(page);
            if(file!=='video-audio-extractor.html' && language==='ja' && width===360) await smoke(page,results,file);
            assert.deepEqual(errors, [], label + ': console errors');
            assert.deepEqual(requests, [], label + ': external runtime requests');
            console.log('PASS ' + label);
          } catch (error) {
            await page.screenshot({ path: path.join(results, `failure-${file.replace(/[^a-z0-9]/gi, '-')}-${language}-${width}x${height}.png`) }).catch(() => {});
            throw error;
          } finally {
            await context.close();
          }
        }
      }
    }
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
