'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function repeatAndPause(audio,start) {
  const repeats=await audio.evaluate((el,from)=>window.observeRange('repeat '+from,(on,done)=>{
    const button=document.querySelector('#wavePlayButton');
    const returns=[];
    let playing=false;
    on('playing',()=>{playing=true});
    on('seeked',()=>{
      if(!playing || el.seeking || el.paused || Math.abs(el.currentTime-from)>=.08)return;
      returns.push(el.currentTime);
      if(returns.length===3){
        button.click();
        done({returns,paused:el.paused,time:el.currentTime});
      }
    });
    button.click();
  }),start);
  assert.equal(repeats.returns.length,3,'the playing selection returned to its start three times');
  assert.equal(repeats.paused,true,'Pause stops the repeated selection');
  return repeats.time;
}

async function main() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage({locale:'en-US',viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(path.resolve(process.argv[2] || 'dist/index.html')).href);
    await page.locator('#fileInput').setInputFiles(path.resolve(__dirname,'../tests/fixtures/tone.webm'));
    await page.locator('#editDetails summary').click();
    await page.locator('#trimRange').check();
    await page.locator('#waveReady').waitFor({state:'visible'});
    const audio = page.locator('#waveAudio'), play = page.locator('#wavePlayButton'), loop = page.locator('#waveLoopButton');
    const start = page.locator('#trimStart'), end = page.locator('#trimEnd');
    await start.fill('0.2');
    await end.fill('0.75');
    await audio.evaluate(el => {
      // Every short-lived position is sampled in the media event that produced
      // it. Node/Playwright can be delayed without missing a half-second pass.
      window.observeRange=(label,setup)=>new Promise((resolve,reject)=>{
        const controller=new AbortController();
        const timeout=setTimeout(()=>{
          controller.abort();
          reject(new Error(label+' timed out (time='+el.currentTime+', paused='+el.paused+', seeking='+el.seeking+')'));
        },20000);
        const on=(name,handler)=>el.addEventListener(name,handler,{signal:controller.signal});
        const done=value=>{controller.abort();clearTimeout(timeout);resolve(value)};
        setup(on,done);
      });
      const button=document.querySelector('#wavePlayButton');
      window.firstPass=window.observeRange('first pass',(on,done)=>{
        let start,played=false;
        button.addEventListener('click',()=>{start=el.currentTime},{once:true});
        on('playing',()=>{played=true});
        on('pause',()=>{if(played&&el.paused)done({start,end:el.currentTime})});
      });
      el.currentTime = .55;
    });
    await play.click();
    const first=await page.evaluate(()=>window.firstPass);
    assert.ok(Math.abs(first.start-.2)<.05,'audition always starts at the selected start');
    assert.equal(await loop.getAttribute('aria-pressed'),'false','repeat requires an explicit choice');
    assert.ok(Math.abs(first.end-.75)<.025,'single pass stops at the selected end');
    const seek=await audio.evaluate(el=>window.observeRange('live seeks',(on,done)=>{
      let stage='starting', corrected;
      on('playing',()=>{
        if(stage!=='starting')return;
        stage='before start';
        el.currentTime=0;
      });
      on('seeked',()=>{
        if(stage!=='before start'||el.seeking)return;
        corrected={time:el.currentTime,playing:!el.paused};
        stage='after end';
        el.currentTime=1.9;
      });
      on('pause',()=>{if(stage==='after end'&&el.paused)done({corrected,end:el.currentTime})});
      document.querySelector('#wavePlayButton').click();
    }));
    assert.ok(seek.corrected.playing && Math.abs(seek.corrected.time-.2)<.08,'seeking before the range returns to the start and keeps playing');
    assert.ok(Math.abs(seek.end-.75)<.025,'seeking past the range stops at its end');

    await loop.click();
    assert.equal(await loop.getAttribute('aria-pressed'),'true');
    await repeatAndPause(audio,.2);
    await start.fill('1.6');
    await end.fill('');
    const pausedAt=await repeatAndPause(audio,1.6);
    await page.waitForTimeout(500); // Longer than the loop; a stale timer would restart playback.
    assert.equal(await audio.evaluate(el => el.paused),true);
    assert.ok(Math.abs(await audio.evaluate(el => el.currentTime)-pausedAt)<.01,'pausing cancels loop restarts');
    const endOfTrack=await audio.evaluate(el=>window.observeRange('turn off repeat',(on,done)=>{
      const repeat=document.querySelector('#waveLoopButton');
      on('playing',()=>{if(repeat.getAttribute('aria-pressed')==='true')repeat.click()});
      on('pause',()=>{if(el.paused&&repeat.getAttribute('aria-pressed')==='false')done({end:el.currentTime,duration:el.duration})});
      document.querySelector('#wavePlayButton').click();
    }));
    assert.ok(Math.abs(endOfTrack.end-endOfTrack.duration)<.03,'turning repeat off finishes the current pass');

    await start.fill('0.3');
    await end.fill('1.6');
    const invalid=await audio.evaluate(el=>window.observeRange('invalidate while playing',(on,done)=>{
      const button=document.querySelector('#wavePlayButton');
      on('playing',()=>{
        const end=document.querySelector('#trimEnd');
        end.value='0.1';
        end.dispatchEvent(new Event('input',{bubbles:true}));
      });
      on('pause',()=>{if(el.paused)done({play:button.disabled,loop:document.querySelector('#waveLoopButton').disabled})});
      button.click();
    }));
    assert.ok(invalid.play&&invalid.loop,'invalidating a playing selection stops it and disables both transport controls');

    await end.fill('1.8');
    await loop.click();
    await play.click();
    await page.locator('#fileInput').setInputFiles(path.resolve(__dirname,'../tests/fixtures/two-tones.mkv'));
    await page.locator('[data-audition-track]').first().waitFor();
    assert.ok(await audio.evaluate(el => el.paused && !el.hasAttribute('src')),'replacing the source releases active range playback');
    const editDetails=page.locator('#editDetails');
    if(!await editDetails.evaluate(el=>el.open))await editDetails.locator('summary').click();
    await page.locator('#trimRange').check();
    await page.locator('#waveReady').waitFor({state:'visible'});
    assert.equal(await loop.getAttribute('aria-pressed'),'false','repeat is reset for a new source');
    assert.deepEqual(errors,[]);
    console.log('PASS range audition, exact end, looping at EOF, pause, edit and replacement');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode=1; });
