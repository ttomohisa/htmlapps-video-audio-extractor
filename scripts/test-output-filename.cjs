// Offline behavioral regressions. Synthetic DOM, runner outputs and downloads;
// this is not a browser, codec, layout or actual-file playback test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const { File } = require('node:buffer');
const { gunzipSync } = require('node:zlib');
const inputPath = path.resolve(process.argv[2] || path.join(__dirname, '../src/index.template.html'));
let html = fs.readFileSync(inputPath, 'utf8');
const payload = html.match(/<script\s+id="self-extract-payload"\s+type="application\/octet-stream">([A-Za-z0-9+/=\r\n]+)<\/script>/);
if (payload) html = gunzipSync(Buffer.from(payload[1], 'base64')).toString('utf8');
const lines = html.split('\n');
const functionNames = ['safeBase', 'defaultOutputBase', 'sourceAudioDuration', 'normalizedOutputBase', 'selectedTrack', 'outputSpec', 'virtualInputPath', 'workerFsBlob', 'isCurrentOperation', 'abortError', 'chooseDefaultTrack', 'loadSource', 'extract', 'saveResult', 'setPhase', 'renderFormat', 'cancelCurrent', 'formatName', 'revokeResult'];
const functions = [...functionNames,'canExtract','renderWorkspace','markSettingsChanged','startAnotherExtraction','durationText','resultTime'].map(name => {
  const start = lines.findIndex(line => new RegExp(`^    (?:async )?function ${name}\\(`).test(line));
  assert.ok(start >= 0, 'production function ' + name);
  if (lines[start].trimEnd().endsWith('}')) return lines[start];
  const end = lines.findIndex((line,i) => i > start && /^    }\s*$/.test(line));
  assert.ok(end > start, 'complete function ' + name);
  return lines.slice(start,end+1).join('\n');
}).join('\n');
const editingHelpers = html.match(/    function editsEnabled\(\)[\s\S]*?(?=    function bitrateText\()/)?.[0];
assert.ok(editingHelpers,'editing helper functions present');
const actionEvents = lines.find(line => line.trimStart().startsWith("$('#extractButton').onclick=extract;"));
const fieldEvents = lines.filter(line => line.trimStart().startsWith("$('#formatPanel').addEventListener(")||line.trimStart().startsWith("$('#rangeReset').onclick="));
assert.ok(actionEvents && fieldEvents.length, 'The app action and settings handlers must be tested');
const events = [actionEvents, ...fieldEvents].join('\n');
const translationCode = html.match(/const translations=(\{[\s\S]*?\n    \});/)[1];

function harness() {
  const elements = new Map(), downloads = [], calls = [], revoked = [], storage = [], blobs = [];
  let currentReport = {format:{name:'mov,mp4',duration:2,videoStreamCount:1,audioStreamCount:2},audioStreams:[
    {index:2,title:'First',duration:2,channels:2,sampleRate:48000,codec:{name:'opus',bitRate:128000},copy:{supported:true,format:'opus',extension:'opus'},transcode:{supported:true,formats:['m4a','mp3','wav']}},
    {index:7,default:true,title:'Selected',language:'eng',duration:2,channels:6,sampleRate:48000,codec:{name:'aac',bitRate:192000},copy:{supported:true,format:'m4a',extension:'m4a'},transcode:{supported:true,formats:['m4a','mp3','wav']}}
  ]};
  const element = id => {
    if (!elements.has(id)) elements.set(id, {id:id.slice(1),value:'',disabled:false,hidden:false,textContent:'',style:{setProperty(name,value){this[name]=value;}},dataset:{},attributes:{},listeners:{},focusCount:0,
      classList:{add(){},remove(){},toggle(){}},setAttribute(k,v){this.attributes[k]=v;},removeAttribute(k){delete this.attributes[k];},replaceChildren(){},pause(){this.paused=true;},load(){},
      addEventListener(k,fn){this.listeners[k]=fn;},focus(){this.focusCount++;context.document.activeElement=this;},click(){if(!this.disabled)return this.onclick?.();}
    });
    return elements.get(id);
  };
  const state = {file:null,report:null,selectedIndex:null,result:null,attempt:null,trimEndAuto:true,trimMode:'full',trimStart:'0:00',trimEnd:'',gainMode:'none',wavePreview:null,waveLoading:false,waveAbort:null,waveRequestId:0,waveErrorKey:null,phase:'empty',generation:0,operationId:0,abort:null,outputMode:'copy',mp3Channels:1,aacBitrateKbps:192,mp3BitrateKbps:256,language:'en'};
  let run = async options => ({files:[{name:options.outputs[0],data:new Uint8Array([1,2,3,4])}]});
  const runner = {run:async options=>{calls.push(options);return run(options);}};
  let getRunner = async()=>runner;
  let url = 0;
  const context = vm.createContext({state,$:element,$$:()=>[],Blob,File,AbortController,Uint8Array,Date,Number,Error,TypeError,
    console:{error(){}},setTimeout,requestAnimationFrame:()=>{},matchMedia:()=>({matches:false}),URL:{createObjectURL:blob=>{const uri=`blob:synthetic-${++url}`;blobs.push({uri,blob});return uri;},revokeObjectURL:u=>revoked.push(u)},
    document:{body:{append(){},classList:{add(){},remove(){}}},createElement(tag){assert.equal(tag,'a');return {href:'',download:'',click(){downloads.push({href:this.href,name:this.download});},remove(){}};}},
    BrowserFFmpeg:{videoAudioExtractorInspectArgs:x=>({kind:'inspect',...x}),videoAudioExtractorCopyArgs:x=>({kind:'copy',...x}),videoAudioExtractorTranscodeArgs:x=>({kind:'transcode',...x}),decodeJsonOutput:()=>currentReport},
    getRunner:signal=>getRunner(signal),renderReport(){context.renderFormat();},renderResult(){},announce(){},showToast(){},setSourceError(){},clearAudioPreview(){},
    stopTrackAudition(){},updateAuditionControls(){},
    bytesText:String,sourceFormatLabel:()=> 'MP4',t:s=>s,inspectErrorMessage:String,processErrorMessage:String,diagnosticText:String,
    writeStorage:(...args)=>storage.push(args),storageKeys:{outputMode:'output-mode',aacBitrate:'aac-bitrate',mp3Bitrate:'mp3-bitrate',mp3Channels:'mp3-channels'}
  });
  vm.runInContext(editingHelpers + '\n' + functions + '\n' + events, context, {filename:inputPath});
  const load = async name => context.loadSource(new File(['synthetic'],name,{type:'video/mp4'}));
  return {context,state,downloads,calls,element,load,revoked,storage,blobs,runner,setRun:fn=>{run=fn;},setGetRunner:fn=>{getRunner=fn;},setReport:value=>{currentReport=value;}};
}

test('baseline: source selection uses the actual default stream index and WORKERFS', async()=>{
  const h=harness();await h.load('meeting.mov');await h.context.extract();h.context.saveResult();
  assert.equal(h.state.selectedIndex,7);assert.equal(h.calls[1].args.streamIndex,7);assert.equal(h.calls[1].args.kind,'copy');
  assert.equal(h.calls[1].files[0].workerfs,true);assert.ok(h.calls[1].files[0].data instanceof Blob);
  assert.equal(h.downloads[0].name,'meeting-audio.m4a');
});

for (const action of ['cancel','replace']) {
  test(action+' during initialization releases the caller and disposes only the late runner',async()=>{
    const h=harness();
    const runtime=html.slice(html.indexOf('    async function getRunner('),html.indexOf('    function clearAudioPreview('));
    let started,release,disposed=0;
    const loading=new Promise(resolve=>{started=resolve;});
    const stale=new Promise(resolve=>{release=resolve;});
    let starts=0;
    h.context.BrowserFFmpeg.loadEmbedded=()=>{
      if(++starts===1){started();return stale;}
      return h.runner;
    };
    Object.assign(h.context,{window:h.context,TextDecoder,inflateBase64:async()=>new ArrayBuffer(0)});
    vm.runInContext(runtime,h.context);
    const first=h.load('first.webm');
    await loading;
    if(action==='cancel'){
      h.context.cancelCurrent();
      assert.equal(h.state.phase,'empty');
      assert.equal(h.state.file,null);
      assert.equal(h.context.document.activeElement,h.element('#chooseButton'));
    }
    const second=h.load('second.webm');
    await Promise.all([first,second]);
    assert.equal(h.state.phase,'ready');
    assert.equal(h.state.file.name,'second.webm');
    assert.equal(h.calls.length,1,'only the new source reaches the worker');
    release({dispose(){disposed++;}});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(disposed,1);
    assert.equal(h.state.runner,h.runner);
    await h.context.extract();
    assert.equal(starts,2,'future extractions reuse the initialized runner');
    assert.equal(h.state.result.name,'second-audio.m4a');
  });
}

test('single-track sources go straight to output settings and multitrack sources expose the track selector',async()=>{
  const h=harness();
  h.context.setPhase('empty');
  for(const id of ['#audioPanel','#formatPanel','#actionDock','#singleTrackNote'])assert.equal(h.element(id).hidden,true,id);
  await h.load('interview.mov');
  assert.equal(h.element('#audioPanel').hidden,false);
  assert.equal(h.element('#singleTrackNote').hidden,true);
  const track=h.context.selectedTrack();
  h.setReport({format:{duration:2,videoStreamCount:1,audioStreamCount:1},audioStreams:[track]});
  await h.load('lecture.mov');
  assert.equal(h.element('#audioPanel').hidden,true);
  assert.equal(h.element('#singleTrackNote').hidden,false);
  assert.equal(h.element('#formatPanel').hidden,false);
  assert.equal(h.element('#actionDock').hidden,false);
  assert.equal(h.element('#extractButton').disabled,false);
  h.setReport({format:{videoStreamCount:1,audioStreamCount:0},audioStreams:[]});
  await h.load('silent.mov');
  for(const id of ['#audioPanel','#formatPanel','#actionDock','#singleTrackNote'])assert.equal(h.element(id).hidden,true,id);
});

test('committing a filename preserves the pressed action text nodes during a click',async()=>{
  const h=harness();await h.load('meeting.mov');await h.context.extract();
  h.element('#outputFilename').value='another';
  h.element('#formatPanel').listeners.input();
  for(const id of ['#extractButton','#previousSaveButton']){
    const button=h.element(id),label=button.textContent;
    assert.ok(label);
    Object.defineProperty(button,'textContent',{get:()=>label,set:()=>assert.fail('replaced '+id)});
  }
  h.element('#formatPanel').listeners.change();
});

test('the action slot follows extraction, saving, and a changed draft while keeping a previous download',async()=>{
  const h=harness();await h.load('meeting.mov');
  const button=id=>h.element('#'+id+'Button');
  const assertSlot=active=>{
    for(const id of ['extract','save','cancel'])assert.equal(button(id).hidden,id!==active,id);
    assert.equal(button(active).disabled,false);
  };
  assertSlot('extract');
  assert.equal(button('previousSave').hidden,true);
  let finish;
  h.setGetRunner(()=>new Promise(resolve=>{finish=resolve;}));
  button('extract').focus();
  const pending=button('extract').click();
  assertSlot('cancel');
  assert.equal(h.element('#processingBox').attributes['aria-busy'],'true');
  assert.equal(h.context.document.activeElement,button('cancel'));
  finish(h.runner);await pending;
  assertSlot('save');
  assert.equal(h.context.document.activeElement,button('save'));
  assert.equal(h.element('#resultCard').hidden,false);
  const completed=h.state.result;
  button('extractAgain').click();
  assertSlot('extract');
  assert.equal(h.element('#formatOptions input:checked').focusCount,1);
  assert.equal(button('previousSave').hidden,false);
  button('previousSave').click();
  assert.equal(h.downloads[0].name,completed.name);
  h.element('#outputFilename').value='next';
  h.element('#formatPanel').listeners.input();
  h.setGetRunner(async()=>h.runner);
  h.setRun(async()=>{throw new Error('synthetic failure');});
  await button('extract').click();
  assertSlot('extract');
  assert.equal(h.element('#resultPanel').hidden,false);
  assert.equal(h.element('#resultCard').hidden,true);
  assert.equal(button('previousSave').hidden,false);
  button('previousSave').click();
  assert.deepEqual(h.downloads[1],h.downloads[0]);
  assert.equal(h.state.result,completed);
});

test('baseline: completed output keeps its captured filename after editing the next draft', async()=>{
  const h=harness();await h.load('meeting.mov');await h.context.extract();
  h.element('#outputFilename').value='next run';h.context.saveResult();assert.equal(h.downloads[0].name,'meeting-audio.m4a');
});

test('dotted source default survives repeated blur, extraction and save', async()=>{
  const h=harness();await h.load('lecture.part1.mov');
  assert.equal(h.element('#outputFilename').value,'lecture.part1-audio');
  h.element('#outputFilename').listeners.blur();h.element('#outputFilename').listeners.blur();
  await h.context.extract();h.context.saveResult();assert.equal(h.downloads[0].name,'lecture.part1-audio.m4a');
});

test('dotted custom basenames are idempotent and keep the managed extension separate', async()=>{
  const h=harness();await h.load('meeting.mov');
  for (const name of ['interview.v2.final','会議.最終版','sound.mp3','.hidden']) {
    h.element('#outputFilename').value=name;
    for(let i=0;i<3;i++)assert.equal(h.context.normalizedOutputBase(),name);
  }
  h.element('#outputFilename').value='interview.v2.final';await h.context.extract();h.context.saveResult();
  assert.equal(h.downloads[0].name,'interview.v2.final.m4a');
});

test('unsafe input, empty input and dotted device names sanitize safely and repeatedly',()=>{
  const h=harness();
  for(const [input,expected] of [['bad/name:take','bad-name-take'],['  ..  ','audio'],['','audio'],['CON','CON-file'],['CON'+' '.repeat(107)+'x','CON-file'],['CON.v2','CON-file.v2'],['CON .v2','CON-file.v2'],['lPt9.edit.final','lPt9-file.edit.final'],['NUL.txt','NUL-file.txt'],['take\u0000\u001f\u007f','take---'],['  試験.音声...  ','試験.音声'],['abc \u00a0...','abc'],['...\u00a0...','audio']]){
    h.element('#outputFilename').value=input;
    for(let i=0;i<3;i++)assert.equal(h.context.normalizedOutputBase(),expected,JSON.stringify(input));
  }
});

test('length limits cannot leave a trailing dot, split Unicode or drop the default suffix',async()=>{
  const h=harness();
  for(const name of ['x'.repeat(109)+'.trailing','x'.repeat(109)+'\u3000abc','😀'.repeat(120),'CON.'+'x'.repeat(150)]){
    h.element('#outputFilename').value=name;const first=h.context.normalizedOutputBase();
    assert.ok(first.length<=110);assert.doesNotMatch(first,/[.\s]$/);assert.equal(first.isWellFormed(),true);assert.equal(h.context.normalizedOutputBase(),first);
  }
  await h.load('😀'.repeat(150)+'.part.mov');const first=h.element('#outputFilename').value;
  assert.ok(first.endsWith('-audio'));assert.ok(first.length<=110);assert.equal(h.context.normalizedOutputBase(),first);
});

test('uncluttered filename field retains its name, extension and bilingual labels',()=>{
  assert.doesNotMatch(html, /id="useVideoNameButton"|id="filenameHelp"|class="filename-actions"/);
  assert.match(html, /<input\b[^>]*id="outputFilename"[^>]*aria-describedby="filenameExtension"/);
  const translations=vm.runInNewContext('('+translationCode+')');
  assert.deepEqual(Object.keys(translations.ja).sort(),Object.keys(translations.en).sort());
  assert.equal(translations.ja.outputFilename,'出力ファイル名');
  assert.equal(translations.en.outputFilename,'Output filename');
  assert.ok(!('useVideoName' in translations.ja));
  assert.ok(!('filenameHelp' in translations.en));
  assert.match(translations.en.helpLimitsNote,/preview is unavailable/i);
  assert.match(translations.en.help1,/choose a video/i);
  assert.match(translations.en.help3,/filename and range[\s\S]*save in the same place/i);
  assert.match(translations.ja.help3,/ファイル名と区間を確認[\s\S]*同じ場所で保存/);
  assert.ok(!('helpEdit' in translations.en)&&!('helpFilename' in translations.ja));
});

test('source selection prefills an editable output name without a reset control',async()=>{
  const h=harness();await h.load('lecture.part1.mov');
  assert.equal(h.element('#outputFilename').value,'lecture.part1-audio');
  h.state.outputMode='mp3';h.context.renderFormat();h.element('#outputFilename').value='custom.v2';
  assert.equal(h.context.normalizedOutputBase(),'custom.v2');
  assert.equal(h.state.outputMode,'mp3');
  assert.equal(h.state.selectedIndex,7);
  assert.equal(h.state.mp3Channels,1);
  assert.equal(h.state.mp3BitrateKbps,256);
  assert.equal(h.element('#filenameExtension').textContent,'.mp3');
  assert.deepEqual(h.storage,[]);
});

test('editing the next filename does not rename or revoke an existing completed result',async()=>{
  const h=harness();await h.load('meeting.part1.mov');
  h.element('#outputFilename').value='custom.v2';await h.context.extract();
  const old=h.state.result, oldURL=old.url;
  h.element('#outputFilename').value='second.v3';
  h.context.saveResult();
  assert.equal(h.state.result,old);
  assert.equal(old.url,oldURL);
  assert.equal(h.downloads[0].name,'custom.v2.m4a');
  assert.deepEqual(h.revoked,[]);
  await h.context.extract();h.context.saveResult();
  assert.equal(h.downloads[1].name,'second.v3.m4a');
  assert.deepEqual(h.revoked,[oldURL]);
});

test('filename remains an input-only field, with no secondary reset UI',async()=>{
  const h=harness();h.context.setPhase('empty');
  assert.equal(h.element('#outputFilename').disabled,false);
  assert.equal(h.element('#outputFilename').onclick,undefined);
  h.setReport({format:{videoStreamCount:1,audioStreamCount:0},audioStreams:[]});
  await h.load('silent.mov');
  assert.equal(h.element('#outputFilename').value,'silent-audio');
  h.element('#outputFilename').value='custom';
  assert.equal(h.context.normalizedOutputBase(),'custom');
});

test('filename edits are locked during preparation and processing, then unlocked after cancel',async()=>{
  const h=harness();await h.load('meeting.mov');
  h.element('#outputFilename').value='keep.v2';
  let resolvePreparation;h.setGetRunner(()=>new Promise(resolve=>{resolvePreparation=resolve;}));
  const promise=h.context.extract();
  assert.equal(h.state.phase,'preparing');assert.equal(h.element('#outputFilename').disabled,true);
  h.context.cancelCurrent();resolvePreparation(h.runner);await promise;
  assert.equal(h.element('#outputFilename').disabled,false);
  let started;const processingStarted=new Promise(resolve=>{started=resolve;});
  h.setGetRunner(async()=>h.runner);
  h.setRun(options=>new Promise((resolve,reject)=>{options.signal.addEventListener('abort',()=>reject(h.context.abortError()));started();}));
  const processing=h.context.extract();await processingStarted;
  assert.equal(h.state.phase,'processing');assert.equal(h.element('#outputFilename').disabled,true);
  h.context.cancelCurrent();await processing;
  assert.equal(h.element('#outputFilename').disabled,false);
  assert.equal(h.element('#outputFilename').value,'keep.v2');
});

test('failed retry retains prior completed result while keeping the next draft editable',async()=>{
  const h=harness();await h.load('meeting.mov');h.element('#outputFilename').value='completed.v2';
  await h.context.extract();const old=h.state.result,oldURL=old.url;
  h.setRun(async()=>{throw new Error('synthetic failure');});
  h.element('#outputFilename').value='attempt.v3';await h.context.extract();
  assert.equal(h.state.result,old);
  assert.equal(h.element('#outputFilename').disabled,false);
  assert.equal(h.element('#outputFilename').value,'attempt.v3');
  h.context.saveResult();
  assert.equal(h.downloads[0].name,'completed.v2.m4a');
  assert.equal(h.downloads[0].href,oldURL);
  assert.deepEqual(h.revoked,[]);
});

test('changing sources refills the default; copy and conversion keep the actual selected stream',async()=>{
  const h=harness();await h.load('first.part.mov');
  h.element('#outputFilename').value='old custom';await h.load('second.part.mp4');
  assert.equal(h.element('#outputFilename').value,'second.part-audio');
  for(const mode of ['copy','m4a','mp3','wav']){
    h.state.outputMode=mode;h.context.renderFormat();await h.context.extract();
    const args=h.calls.at(-1).args;
    assert.equal(args.streamIndex,7);
    assert.equal(args.kind,mode==='copy'?'copy':'transcode');
    assert.equal(args.format,mode==='copy'?'m4a':mode);
    if(mode==='mp3'){assert.equal(args.bitrateKbps,256);assert.equal(args.channels,1);}
    assert.equal(h.state.result.name,`second.part-audio.${mode==='copy'?'m4a':mode}`);
  }
});

test('selected audio duration takes priority over container and processing snapshots settings', async()=>{
  const h=harness();
  h.setReport({format:{name:'mov,mp4',duration:240,videoStreamCount:1,audioStreamCount:2},audioStreams:[
    {index:2,duration:240,channels:2,sampleRate:48000,codec:{name:'opus',bitRate:128000},copy:{supported:true,format:'opus',extension:'opus'},transcode:{supported:true,formats:['m4a','mp3','wav']}},
    {index:7,default:true,duration:12.5,channels:6,sampleRate:48000,codec:{name:'aac',bitRate:192000},copy:{supported:true,format:'m4a',extension:'m4a'},transcode:{supported:true,formats:['m4a','mp3','wav']}}
  ]});
  await h.load('lecture.mov');h.state.outputMode='mp3';h.state.mp3BitrateKbps=320;h.context.renderFormat();
  h.element('#outputFilename').value='captured.v2';
  let continuePreparation;h.setGetRunner(()=>new Promise(resolve=>{continuePreparation=resolve;}));
  const promise=h.context.extract();
  assert.equal(h.state.phase,'preparing');
  for(const selector of ['#outputFilename','#aacBitrate','#mp3Bitrate','#mp3Channels'])assert.equal(h.element(selector).disabled,true,selector);
  // Programmatic mutations simulate a stale handler firing despite disabled controls.
  h.element('#outputFilename').value='late-edit';h.state.mp3BitrateKbps=128;h.state.mp3Channels=2;
  continuePreparation(h.runner);await promise;
  assert.equal(h.calls.at(-1).args.kind,'transcode');assert.equal(h.calls.at(-1).args.bitrateKbps,320);
  assert.equal(h.calls.at(-1).args.channels,1);assert.equal(h.state.result.name,'captured.v2.mp3');
  assert.equal(h.state.result.duration,12.5);assert.equal(h.context.sourceAudioDuration(h.state.report.audioStreams[0]),240);
  assert.equal(h.element('#outputFilename').disabled,false);assert.equal(h.element('#mp3Bitrate').disabled,false);
});

test('missing track duration falls back to positive container duration only', async()=>{
  const h=harness();await h.load('fallback.mov');
  const tr=h.state.report.audioStreams.find(x=>x.index===7);
  assert.equal(h.context.sourceAudioDuration(tr),2);
  tr.duration=0;assert.equal(h.context.sourceAudioDuration(tr),2);
  tr.duration=Number.NaN;h.state.report.format.duration=-3;assert.equal(h.context.sourceAudioDuration(tr),null);
});

test('encoding method and size estimate stay beside the action in the dock',async()=>{
  const dock=html.match(/<section\b[^>]*id="actionDock"[^>]*>([\s\S]*?)<!-- APP:END -->/)[1];
  const row=dock.slice(dock.indexOf('<div class="dock-row">'));
  assert.match(row,/<div class="output-facts"[^>]*>[\s\S]*?id="methodSummary"[\s\S]*?id="outputEstimate"[\s\S]*?<\/div>/);
  assert.match(row,/id="extractButton"/);
  assert.ok(!dock.includes('id="outputFilename"'),'filename remains its own settings field');
  const h=harness();await h.load('meeting.mov');
  assert.equal(h.element('#formatDescription').textContent,'copyHint');
  h.state.outputMode='wav';h.context.renderFormat();
  assert.equal(h.element('#formatDescription').textContent,'wavHint');
  assert.equal(h.element('#methodSummary').textContent,'wavMethod');
  assert.equal(h.element('#outputEstimate').textContent,'approx');
  h.state.outputMode='mp3';h.context.renderFormat();
  assert.equal(h.element('#formatDescription').textContent,'mp3Hint');
  assert.equal(h.element('#methodSummary').textContent,'mp3Method');
  assert.equal(h.element('#outputEstimate').textContent,'approx');
  h.state.outputMode='m4a';h.context.renderFormat();
  assert.equal(h.element('#formatDescription').textContent,'m4aHint');
});


function syntheticWav(rate=8000,channels=1,seconds=2,amplitude=1000){
  const frames=Math.round(rate*seconds),bytes=frames*channels*2;
  const out=new Uint8Array(44+bytes),v=new DataView(out.buffer);
  for(const [at,tag] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])for(let i=0;i<tag.length;i++)out[at+i]=tag.charCodeAt(i);
  v.setUint32(4,36+bytes,true);v.setUint32(16,16,true);v.setUint16(20,1,true);
  v.setUint16(22,channels,true);v.setUint32(24,rate,true);v.setUint32(28,rate*channels*2,true);
  v.setUint16(32,channels*2,true);v.setUint16(34,16,true);v.setUint32(40,bytes,true);
  for(let i=0;i<frames*channels;i++)v.setInt16(44+i*2,amplitude,true);
  return out;
}


test('waveform envelope reads local WAV and preserves the whole duration',()=>{
  const h=harness(),source=syntheticWav(8000,1,2,1000);
  const info=h.context.inspectWavePcm(source),preview=h.context.createWavePreview(source,1e7);
  assert.equal(info.frames,16000);
  assert.equal(info.duration,2);
  assert.equal(preview.duration,2);
  assert.equal(preview.blob.size,source.length);
  assert.equal(preview.blob.type,'audio/wav');
  assert.ok(!Object.values(preview).some(value=>ArrayBuffer.isView(value)&&value.byteLength>=source.length),'no retained decoded WAV view');
  assert.equal(preview.peaks.length,640);
  assert.ok(preview.peaks.every(v=>v>0&&v<0.05));
  assert.equal(h.context.waveTime(65.25),'1:05.25');
  assert.equal(h.context.waveTime(3661),'1:01:01');
});

test('cached full-track waveform is reused when exporting a time-range WAV',async()=>{
  const h=harness();await h.load('meeting.mov');
  const tr=h.state.report.audioStreams.find(x=>x.index===7);tr.channels=1;tr.sampleRate=8000;
  const data=syntheticWav(8000,1,2,1250),before=h.calls.length;
  h.state.wavePreview={...h.context.createWavePreview(data,1e7),trackIndex:tr.index,generation:h.state.generation};
  const previewUrl=h.state.wavePreview.url;
  h.state.trimMode='range';h.element('#trimStart').value='0:00.2';h.element('#trimEnd').value='0:00.7';
  h.context.renderFormat();await h.context.extract();
  assert.equal(h.calls.length,before,'cached WAV should avoid a second FFmpeg operation');
  assert.equal(h.state.result.duration,.5);
  const exported=new Uint8Array(await h.blobs.at(-1).blob.arrayBuffer());
  assert.equal(new DataView(exported.buffer).getInt16(44,true),1250);
  assert.equal(exported.length,44+8000);
  await h.load('other.mov');
  assert.ok(h.revoked.includes(previewUrl),'new source releases waveform preview');
  assert.equal(h.state.wavePreview,null);
});

test('measured WAV size is checked before caching or writing even a short selection',async()=>{
  const h=harness(),data=syntheticWav(48000,2,2);
  const needed=h.context.editBufferBytes(h.context.inspectWavePcm(data));
  assert.ok(needed>2*data.length,'includes waveform peaks and bounded processing buffers');
  assert.throws(()=>h.context.createWavePreview(data,needed-1),/memory limit/);
  assert.equal(h.blobs.length,0,'does not allocate a preview URL over budget');
  const config={start:0,end:.1,gain:'none',maxBytes:needed-1};
  await assert.rejects(h.context.editWavPcm16(data,config,null),/memory limit/);
  const preview=h.context.createWavePreview(data,needed);
  const wav=await h.context.editWavPcm16(preview,{...config,maxBytes:needed},null);
  assert.equal(wav.blob.size,44+4800*4);
});

test('compressed edits include the requested bitrate and temporary encoder output',async()=>{
  const h=harness();await h.load('meeting.mov');
  const track=h.context.selectedTrack();
  Object.assign(track,{duration:660,channels:2,sampleRate:48000});
  h.state.outputMode='wav';h.state.gainMode='normalize';h.context.renderFormat();
  const wav=h.context.trackEditCapacity(track);
  assert.equal(wav.error,null);
  h.state.outputMode='mp3';h.state.mp3BitrateKbps=320;h.context.renderFormat();
  const mp3=h.context.trackEditCapacity(track);
  assert.ok(mp3.bytes>2*660*48000*4 + 660*320000/8,'WAV, Ogg and in-flight MP3');
  assert.equal(mp3.error,'editTooLarge');
  assert.equal(h.element('#extractButton').disabled,true);
  h.element('#mp3Bitrate').listeners.change({target:{value:'128'}});
  assert.equal(h.element('#extractButton').disabled,false);
  const smaller=h.context.trackEditCapacity(track);
  assert.ok(wav.bytes<smaller.bytes && smaller.bytes<mp3.bytes);
  assert.equal(h.context.editConfiguration(track).bitrateKbps,128);
  h.state.outputMode='m4a';h.state.aacBitrateKbps=256;h.context.renderFormat();
  assert.equal(h.context.trackEditCapacity(track).error,'editTooLarge');
  h.element('#gainMode').listeners.change({target:{value:'none'}});
  assert.equal(h.element('#extractButton').disabled,false,'whole-track extraction remains available');
});

test('large cached selections read bounded chunks and can cancel between them',async()=>{
  const h=harness(),data=syntheticWav(48000,2,5);
  const preview=h.context.createWavePreview(data,1e7);
  const reads=[],slice=preview.blob.slice.bind(preview.blob);
  preview.blob.slice=(from,to)=>{reads.push([from,to]);return slice(from,to);};
  const config={start:.25,end:4.75,gain:'normalize',maxBytes:1e7};
  const controller=new AbortController();
  await assert.rejects(h.context.editWavPcm16(preview,config,controller.signal,()=>controller.abort(),'mp3'),{name:'AbortError'});
  assert.equal(reads.length,1,'no further reads after cancel');
  reads.length=0;
  const result=await h.context.editWavPcm16(preview,config,null);
  assert.ok(reads.length>=4);
  assert.ok(reads.every(([from,to])=>from>=44+12000*4 && to<=44+228000*4 && to-from<=256*1024));
  assert.equal(result.blob.size,44+216000*4);
  assert.deepEqual(new Uint8Array(await preview.blob.arrayBuffer()),data,'normalization preserves the original preview');
});


test('source duration prefills End and toggling range prepares waveform without a separate button',async()=>{
  const h=harness();await h.load('lecture.mov');
  assert.equal(h.element('#trimEnd').value,'0:02');
  assert.equal(h.state.trimEndAuto,true);
  assert.doesNotMatch(html,/id="trimHint"|data-i18n="waveHint"/);
  assert.match(html,/id="waveLoadButton"[^>]*hidden/,'reload action starts hidden');
  assert.ok(!html.includes('>波形を表示</button>'),'no explicit Show waveform action');

  const tr=h.state.report.audioStreams.find(x=>x.index===7);
  tr.channels=1;tr.sampleRate=8000;
  const decodedEnd=2+27/8000;
  h.setRun(async options=>({files:[{name:options.outputs[0],data:syntheticWav(8000,1,decodedEnd,1000)}]}));
  const change=h.element('#trimMode').listeners.change;
  assert.equal(typeof change,'function');
  change({target:{value:'range'}});
  for(let i=0;i<15&&!h.state.wavePreview;i++)await new Promise(resolve=>setTimeout(resolve,0));
  assert.ok(h.state.wavePreview,'waveform prepared automatically');
  assert.equal(h.state.wavePreview.duration,decodedEnd);
  assert.equal(h.element('#trimEnd').value,'0:02.003');
  assert.equal(h.context.waveBounds().end,decodedEnd,'untouched End previews through the final sample');
  assert.equal(h.context.editConfiguration(tr).end,decodedEnd);
  assert.equal(h.element('#waveLoadButton').hidden,true,'no extra waveform button');
  assert.equal(h.calls.at(-1).args.format,'wav','preview uses pinned WAV decoder');

  h.element('#trimEnd').value='0:01.25';
  h.element('#trimEnd').listeners.input();
  assert.equal(h.state.trimEndAuto,false,'manual end is no longer default-controlled');
  assert.equal(h.element('#trimEnd').value,'0:01.25');
  h.element('#trimMode').listeners.change({target:{value:'full'}});
  assert.equal(h.state.wavePreview,null,'switching off range releases waveform');
});

test('before waveform decoding, range length follows valid input, clears on errors and resets to the track',async()=>{
  const h=harness();await h.load('interview.mov');
  const tr=h.context.selectedTrack();tr.channels=1;tr.sampleRate=8000;
  let release;h.setGetRunner(()=>new Promise(resolve=>{release=resolve;}));
  h.element('#trimMode').listeners.change({target:{value:'range'}});
  const length=h.element('#rangeLength');
  assert.equal(h.state.waveLoading,true);
  assert.equal(h.state.wavePreview,null);
  assert.equal(length.textContent,'0:02');
  const enter=(id,value)=>{
    const field=h.element('#'+id);
    field.value=value;field.listeners.input();
  };
  enter('trimStart','0:00.25');enter('trimEnd','0:00.75');
  assert.equal(length.textContent,'0:00.50');
  enter('trimEnd','0.255');
  assert.equal(length.textContent,'0:00.005');
  for(const [invalid,reason] of [['0.25','reversedRange'],['0.24','reversedRange'],['bad','badEnd'],['2.001','pastEnd'],['4','pastEnd']]){
    enter('trimEnd',invalid);
    assert.equal(length.textContent,'—');
    assert.equal(h.element('#editError').hidden,false);
    assert.equal(h.element('#editError').textContent,reason);
    assert.equal(h.element('#trimEnd').attributes['aria-invalid'],'true');
    assert.equal(h.element('#trimStart').attributes['aria-invalid'],'false');
  }
  h.element('#rangeReset').click();
  assert.equal(h.state.trimMode,'range');
  assert.equal(h.context.parseAudioTime(h.element('#trimStart').value),0);
  assert.equal(h.context.parseAudioTime(h.element('#trimEnd').value),2);
  assert.equal(h.state.trimEndAuto,true);
  assert.equal(h.element('#editError').hidden,true);
  assert.equal(length.textContent,'0:02');
  h.context.cancelWaveLoad();release(h.runner);
  tr.duration=0;h.state.report.format.duration=null;
  h.context.renderFormat();
  assert.equal(length.textContent,'—');
  assert.equal(h.element('#extractButton').disabled,true);
});


test('cancelling an in-flight waveform load aborts its worker and allows retry',async()=>{
  const h=harness();await h.load('first.mov');
  const tr=h.state.report.audioStreams.find(x=>x.index===7);tr.channels=1;tr.sampleRate=8000;
  h.state.trimMode='range';
  let pending;
  h.setRun(options=>new Promise(resolve=>{pending={resolve,options};}));
  const first=h.context.loadWavePreview();
  for(let i=0;i<10&&!pending;i++)await new Promise(resolve=>setTimeout(resolve,0));
  assert.ok(pending,'wave runner started');
  assert.equal(h.state.waveLoading,true);
  h.context.cancelWaveLoad();
  assert.equal(pending.options.signal.aborted,true,'worker cancellation signaled');
  assert.equal(h.state.waveLoading,false);
  assert.equal(h.state.waveErrorKey,'waveCancelled');
  pending.resolve({files:[{name:pending.options.outputs[0],data:syntheticWav()}]});
  await first;
  assert.equal(h.state.wavePreview,null,'late waveform is discarded');
  h.setRun(async options=>({files:[{name:options.outputs[0],data:syntheticWav()}]}));
  await h.context.loadWavePreview();
  assert.equal(h.state.wavePreview?.duration,2,'retry can load waveform');
  assert.equal(h.state.waveErrorKey,null);
});

test('switching source invalidates a pending waveform and discards late PCM data',async()=>{
  const h=harness();await h.load('first.mov');
  const tr=h.state.report.audioStreams.find(x=>x.index===7);tr.channels=1;tr.sampleRate=8000;
  h.state.trimMode='range';
  let pending;
  h.setRun(options=>new Promise(resolve=>{pending={resolve,options};}));
  const wave=h.context.loadWavePreview();
  for(let i=0;i<10&&!pending;i++)await new Promise(resolve=>setTimeout(resolve,0));
  assert.ok(pending,'wave runner started');
  const oldPending=pending;
  h.setRun(async options=>({files:[{name:options.outputs[0],data:syntheticWav()}]}));
  const promise=h.load('second.mov');
  assert.equal(oldPending.options.signal.aborted,true,'old waveform worker aborted');
  oldPending.resolve({files:[{name:oldPending.options.outputs[0],data:syntheticWav()}]});
  await wave;
  await promise;
  assert.equal(h.state.wavePreview,null,'old source cannot set new waveform');
  assert.equal(h.state.trimMode,'full','new source starts without stale trim setting');
  assert.equal(h.element('#trimEnd').value,'0:02','new source end reset');
});

test('time entry accepts m:ss and h:mm:ss but rejects malformed input',()=>{
  const h=harness();
  assert.equal(h.context.parseAudioTime('5:00'),300);
  assert.equal(h.context.parseAudioTime('1:02:03.5'),3723.5);
  assert.equal(h.context.parseAudioTime('20.25'),20.25);
  for(const value of ['','-1','1:60','1:03:69','1:2:3:4','abc','1:xx','1.5:00','1:02.5:03'])assert.equal(h.context.parseAudioTime(value),null,value);
});

test('turning off edits restores the previously selected audio output',async()=>{
  const h=harness();await h.load('meeting.mov');
  h.context.selectedTrack().channels=2;
  for (const format of ['mp3','m4a']) {
    h.state.outputMode=format;h.context.renderFormat();
    h.state.trimMode='range';h.element('#trimStart').value='0:00';h.element('#trimEnd').value='0:01';
    h.context.renderFormat();
    assert.equal(h.state.outputMode,format);
    assert.equal(h.state.preEditOutputMode,format);
    h.state.trimMode='full';h.context.renderFormat();
    assert.equal(h.state.outputMode,format);
    assert.equal(h.state.preEditOutputMode,null);
  }
});

test('edited compression preserves the chosen bitrate and encodes just the edited interval',async()=>{
  const h=harness();await h.load('meeting.mov');
  const track=h.context.selectedTrack();track.channels=1;track.sampleRate=8000;
  h.state.outputMode='mp3';h.state.trimMode='range';h.state.gainMode='6';
  h.element('#trimStart').value='0.25';h.element('#trimEnd').value='0.75';
  h.context.renderFormat();
  h.setRun(async options=>({files:[{name:options.outputs[0],data:options.args.format==='wav'?syntheticWav():Uint8Array.of(1,2,3)}]}));
  await h.context.extract();
  assert.equal(h.state.result?.name,'meeting-audio.mp3');
  const [decode,encode]=h.calls.slice(-2);
  assert.equal(decode.args.streamIndex,7);assert.equal(decode.args.format,'wav');
  assert.equal(encode.args.streamIndex,0);assert.equal(encode.args.format,'mp3');
  assert.equal(encode.args.bitrateKbps,256);assert.equal(encode.args.channels,1);
  assert.equal(encode.files[0].workerfs,true);
  assert.equal(h.state.result.duration,.5);
});

test('cancelling the final compressed encode keeps the previously saved clip available',async()=>{
  const h=harness();await h.load('meeting.mov');await h.context.extract();
  const previous=h.state.result;
  const track=h.context.selectedTrack();track.channels=1;track.sampleRate=8000;
  h.state.gainMode='normalize';h.state.outputMode='mp3';h.context.renderFormat();
  let started;
  const encoding=new Promise(resolve=>{started=resolve;});
  h.setRun(options=>{
    if(options.args.format==='wav')return {files:[{name:options.outputs[0],data:syntheticWav()}]};
    return new Promise((resolve,reject)=>{
      options.signal.addEventListener('abort',()=>reject(h.context.abortError()),{once:true});
      started();
    });
  });
  const pending=h.context.extract();
  await encoding;h.context.cancelCurrent();await pending;
  assert.equal(h.state.result,previous);
  assert.equal(h.state.attempt.kind,'cancelled');
  assert.equal(h.element('#outputFilename').disabled,false);
  h.context.saveResult();assert.equal(h.downloads[0].href,previous.url);
});

test('time-range edit cuts precisely to WAV and increases gain without changing the input',async()=>{
  const h=harness();await h.load('meeting.mov');
  const track=h.state.report.audioStreams.find(x=>x.index===7);
  track.channels=1;track.sampleRate=8000;
  const original=syntheticWav();
  h.setRun(async options=>({files:[{name:options.outputs[0],data:original}]}));
  h.state.trimMode='range';h.state.gainMode='6';
  h.element('#trimStart').value='0:00.25';h.element('#trimEnd').value='0:00.75';
  h.context.renderFormat();
  assert.equal(h.state.outputMode,'wav');
  assert.equal(h.context.outputSpec().mode,'edit');
  assert.equal(h.element('#editError').hidden,true);
  await h.context.extract();
  assert.equal(h.calls.at(-1).args.format,'wav');
  assert.equal(h.state.result.name,'meeting-audio.wav');
  assert.equal(h.state.result.duration,.5);
  assert.equal(h.state.result.range.start,.25);
  assert.equal(h.state.result.range.end,.75);
  const bytes=new Uint8Array(await h.blobs.at(-1).blob.arrayBuffer()),view=new DataView(bytes.buffer);
  assert.equal(bytes.length,44+8000);
  assert.equal(view.getUint32(24,true),8000);
  assert.ok(view.getInt16(44,true)>1900&&view.getInt16(44,true)<2100);
  assert.equal(new DataView(original.buffer).getInt16(44,true),1000,'source untouched');
});

test('time-range metadata records the frames actually written when inspection overestimates the track',async()=>{
  const h=harness(),source=syntheticWav(8000,1,.7);
  const edited=await h.context.editWavPcm16(source,{start:.25002,end:.75,gain:'none',maxBytes:1e7},null);
  assert.equal(edited.start,.25);
  assert.equal(edited.end,.7);
  assert.equal(edited.duration,.45);
});

test('edited results use the range and name selected before awaiting the runner and survive a failed retry',async()=>{
  const h=harness();await h.load('lecture.mov');
  const tr=h.context.selectedTrack();tr.channels=1;tr.sampleRate=8000;
  h.state.outputMode='wav';h.state.trimMode='range';
  h.element('#trimStart').value='0.25';h.element('#trimEnd').value='0.75';
  h.element('#outputFilename').value='clip.v2';
  h.context.renderFormat();
  let resume;h.setGetRunner(()=>new Promise(resolve=>{resume=resolve;}));
  h.setRun(async options=>({files:[{name:options.outputs[0],data:syntheticWav(8000,1,.7)}]}));
  const extracting=h.context.extract();
  h.state.trimMode='full';h.element('#trimEnd').value='1.50';
  h.element('#outputFilename').value='different';
  resume(h.runner);await extracting;
  const completed=h.state.result;
  assert.equal(completed.name,'clip.v2.wav');
  assert.equal(completed.range.start,.25);
  assert.equal(completed.range.end,.7);
  assert.equal(completed.duration,.45);
  h.setGetRunner(async()=>h.runner);
  h.setRun(async()=>{throw new Error('synthetic failure');});
  await h.context.extract();h.context.saveResult();
  assert.equal(h.state.result,completed);assert.equal(h.downloads[0].name,completed.name);
});

test('whole-track volume editing includes all decoded frames when the duration estimate is short',async()=>{
  const h=harness();await h.load('meeting.mov');
  const tr=h.context.selectedTrack();tr.channels=1;tr.sampleRate=8000;tr.duration=1.6;
  h.state.gainMode='-6';
  const edit=h.context.editConfiguration(tr);
  const edited=await h.context.editWavPcm16(syntheticWav(),edit,null);
  assert.equal(edited.end,2);
  assert.equal(edited.duration,2);
});

test('edit eligibility updates before edits, leaves whole-track extraction available, and preserves field validation',async()=>{
  const h=harness();await h.load('meeting.mov');
  const tr=h.context.selectedTrack();
  const range=h.element('#trimRange'),gain={disabled:false};
  h.context.$$=selector=>[...(selector.includes('#trimRange')?[range]:[]),...(selector.includes('#gainMode option')?[gain]:[])];
  h.context.t=(key,vars)=>key==='editCapacity'?`${key} ${vars.needed} / ${vars.limit} MiB`:key;
  h.context.renderFormat();
  assert.match(h.element('#editAvailability').textContent,/editMultichannel/);
  assert.equal(range.disabled,true);assert.equal(gain.disabled,true);
  assert.equal(h.element('#extractButton').disabled,false);
  tr.channels=2;tr.sampleRate=48000;tr.duration=900;
  h.context.renderFormat();
  assert.match(h.element('#editAvailability').textContent,/editTooLarge/,'900s fits as PCM alone but not with temporary buffers');
  assert.equal(range.disabled,true);
  assert.equal(h.element('#extractButton').disabled,false);
  tr.duration=450;
  h.context.renderFormat();
  assert.match(h.element('#editCapacityEstimate').textContent,/165\.3 \/ 256 MiB/);
  assert.equal(range.disabled,false);assert.equal(gain.disabled,false);
  h.state.trimMode='range';h.element('#trimStart').value='bad';
  h.context.renderFormat();
  assert.equal(h.element('#editError').textContent,'badStart');
  assert.equal(h.element('#trimStart').attributes['aria-invalid'],'true');
  assert.equal(range.disabled,false);
  h.context.matchMedia=()=>({matches:true});
  h.context.renderFormat();
  assert.match(h.element('#editAvailability').textContent,/editTooLarge/);
  assert.match(h.element('#editAvailability').textContent,/165\.3 \/ 128 MiB/);
  assert.equal(range.disabled,true);assert.equal(gain.disabled,true);
  assert.equal(h.state.trimMode,'range','a resize must not silently turn a clip into a whole-track export');
  assert.equal(h.element('#extractButton').disabled,true);
  h.element('#trimMode').listeners.change({target:{value:'full'}});
  assert.equal(h.element('#extractButton').disabled,false);
  tr.duration=0;h.state.report.format.duration=0;
  h.context.renderFormat();
  assert.match(h.element('#editAvailability').textContent,/trimDurationUnknown/);
  tr.duration=1;tr.sampleRate=0;
  h.context.renderFormat();
  assert.match(h.element('#editAvailability').textContent,/editMetadataMissing/);
  tr.sampleRate=48000;tr.transcode.formats=['mp3'];
  h.context.renderFormat();
  assert.match(h.element('#editAvailability').textContent,/editUnsupported/);
});

test('peak normalization reaches -1 dBFS and rejects invalid or oversize ranges',async()=>{
  const h=harness();await h.load('meeting.mov');
  const tr=h.state.report.audioStreams.find(x=>x.index===7);tr.channels=1;tr.sampleRate=8000;
  h.setRun(async options=>({files:[{name:options.outputs[0],data:syntheticWav(8000,1,2,1000)}]}));
  h.state.gainMode='normalize';
  h.context.renderFormat();assert.equal(h.element('#editError').hidden,true);
  await h.context.extract();
  const wave=new Uint8Array(await h.blobs.at(-1).blob.arrayBuffer());
  const value=new DataView(wave.buffer).getInt16(44,true);
  assert.ok(value>=29100&&value<=29300,'normalized peak near -1 dBFS');
  h.state.trimMode='range';h.element('#trimStart').value='1:58';
  h.element('#trimEnd').value='1:00';
  assert.equal(h.context.editConfiguration(tr).error,'trimInvalid');
  tr.duration=100000;
  assert.equal(h.context.editConfiguration(tr).error,'editTooLarge');
});


test('silent peak normalization remains silence, even across stereo channels',async()=>{
  const h=harness(),source=syntheticWav(8000,2,0.4,0);
  const done=await h.context.editWavPcm16(source,{start:0,end:.4,gain:'normalize',maxBytes:1e7},null);
  assert.equal(done.duration,.4);
  const bytes=new Uint8Array(await done.blob.arrayBuffer()),view=new DataView(bytes.buffer);
  assert.equal(view.getUint16(22,true),2);
  assert.equal(view.getUint32(40,true),8000*.4*4);
  assert.equal(view.getInt16(44,true),0);
  assert.equal(view.getInt16(bytes.length-2,true),0);
});

test('positive gain clips safely at PCM16 bounds without wrapping',async()=>{
  const h=harness(),source=syntheticWav(8000,2,.2,25000);
  const edited=await h.context.editWavPcm16(source,{start:0,end:.2,gain:'6',maxBytes:1e7},null);
  const view=new DataView(await edited.blob.arrayBuffer());
  assert.equal(view.getInt16(44,true),32767);
  assert.equal(view.getInt16(46,true),32767);
  assert.equal(new DataView(source.buffer).getInt16(44,true),25000,'original unchanged');
});

test('PCM editing rejects malformed and over-budget files, and respects cancellation',async()=>{
  const h=harness();
  await assert.rejects(h.context.editWavPcm16(new Uint8Array(44),{start:0,end:.2,gain:'none',maxBytes:1e7},null),/WAV|header|chunk|PCM/i);
  await assert.rejects(h.context.editWavPcm16(syntheticWav(),{start:0,end:1,gain:'none',maxBytes:3},null),/memory limit/i);
  const controller=new AbortController();controller.abort();
  await assert.rejects(h.context.editWavPcm16(syntheticWav(),{start:0,end:1,gain:'normalize',maxBytes:1e7},controller.signal),e=>e?.name==='AbortError');
  const done=await h.context.editWavPcm16(syntheticWav(8000,1,.2,100),{start:.05,end:.1,gain:'none',maxBytes:1e7},null);
  assert.ok(Math.abs(done.duration-.05)<1e-8);
  assert.equal(done.blob.size,44+800,'short boundary output');
});

test('the cached editing path switches progress to determinate and reaches 100%',async()=>{
  const h=harness();await h.load('meeting.mov');
  const tr=h.state.report.audioStreams.find(x=>x.index===7);
  tr.channels=1;tr.sampleRate=8000;
  const progress=h.element('#progressTrack');
  const removed=[];progress.classList.remove=x=>removed.push(x);
  h.state.wavePreview={...h.context.createWavePreview(syntheticWav(),1e7),trackIndex:tr.index,generation:h.state.generation};
  h.state.trimMode='range';h.element('#trimStart').value='0:00.1';h.element('#trimEnd').value='0:00.6';
  h.context.renderFormat();await h.context.extract();
  assert.ok(removed.includes('indeterminate'),'WAV PCM pass must leave indeterminate mode');
  assert.equal(h.element('#progressBar').style.width,'100%','cached editing reaches 100%');
  assert.equal(progress.attributes['aria-valuenow'],undefined,'completed state clears busy progress ARIA value');
});

test('runtime privacy and preference boundaries remain unchanged',()=>{
  assert.match(html,/connect-src 'none'/);assert.match(html,/workerfs:true/);assert.doesNotMatch(functions,/\.arrayBuffer\(/);
  const keys=vm.runInNewContext('('+html.match(/const storageKeys=(\{[^\n]+\});/)[1]+')');assert.equal(Object.keys(keys).length,5);
  const appCode=html.slice(html.indexOf('const APP_CONFIG='));
  assert.doesNotMatch(appCode,/fetch\s*\(|XMLHttpRequest|sendBeacon\s*\(/);
});
