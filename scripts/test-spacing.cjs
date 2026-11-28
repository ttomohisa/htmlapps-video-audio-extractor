// Visual structure and 8px-spacing regressions for source and generated standalone HTML.
// DOM/CSS assertions only: real-device layout is exercised separately in Chromium.
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');

const filename = path.resolve(process.argv[2] || path.join(__dirname, '../src/index.template.html'));
let html = fs.readFileSync(filename, 'utf8');
const compressed = html.match(/<script\s+id="self-extract-payload"\s+type="application\/octet-stream">([A-Za-z0-9+/=\r\n]+)<\/script>/);
if (compressed) html = gunzipSync(Buffer.from(compressed[1], 'base64')).toString('utf8');
const style = html.match(/<style>([\s\S]*?)<\/style>/);
assert.ok(style, 'standalone app style block is present');
const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];

test('all authored padding, margin and gap values align to an 8px grid', () => {
  const declarations = [...style[1].matchAll(/(?:^|[;{])\s*((?:margin|padding)(?:-(?:top|bottom|left|right|inline|block|inline-start|inline-end))?|gap|row-gap|column-gap)\s*:\s*([^;}]+)/g)];
  assert.ok(declarations.length > 150, 'check the entire app stylesheet');
  for (const [, property, value] of declarations) {
    for (const match of value.matchAll(/(-?\d+)px/g)) {
      const size = Number(match[1]);
      assert.equal(size % 8, 0, property + ': ' + value + ' (' + size + 'px)');
    }
  }
  for (const [, value] of html.matchAll(/\bstyle="([^"]+)"/g)) {
    for (const [, property, spacing] of value.matchAll(/(?:^|;)\s*((?:margin|padding)(?:-[\w-]+)?|gap)\s*:\s*([^;]+)/g)) {
      for (const match of spacing.matchAll(/(-?\d+)px/g)) {
        assert.equal(Number(match[1]) % 8, 0, property + ': ' + spacing + ' (inline)');
      }
    }
  }
});

test('intro omits a visible hero heading but retains a semantic page heading', () => {
  assert.match(html, /<h1\s+class="sr-only"\s+data-i18n="introTitle">/);
  const intro = html.match(/<section class="page-intro">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(intro, 'intro is present');
  assert.doesNotMatch(intro, /<h[1-6]\b/);
  assert.match(intro, /data-i18n="lead"/);
  assert.match(html, /body\.has-source \.page-intro\{display:none\}/);
  assert.match(html, /\.local-badge\{display:none\}/);
});

test('one workspace presents a source, optional track selection and four native output choices', () => {
  assert.doesNotMatch(main,/\sdata-mobile-page(?:-target)?=|class="[^"]*\b(?:step-number|mobile-tab)\b/);
  const source = main.match(/<section\b[^>]*id="videoPanel"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.match(source, /id="sourceCard"[\s\S]*id="singleTrackNote"/);
  assert.match(main, /<section\b(?=[^>]*id="audioPanel")(?=[^>]*\bhidden\b)[^>]*>[\s\S]*?id="trackList"/);
  const group = main.match(/<div\b[^>]*id="formatOptions"[^>]*>[\s\S]*?<\/div>/)[0];
  assert.match(group,/role="radiogroup"/);
  assert.match(group,/aria-describedby="formatDescription"/);
  assert.deepEqual([...group.matchAll(/<input\b[^>]*name="outputMode"[^>]*value="([^"]+)"/g)].map(match=>match[1]).sort(),['copy','m4a','mp3','wav']);
  for(const choice of ['format-choice','track-option']){
    const selectedRules = [...style[1].matchAll(new RegExp('\\.'+choice+'\\.selected[^{}]*\\{([^}]+)\\}','g'))].map(match=>match[1]).join(';');
    assert.match(selectedRules,/(?:background|border(?:-color)?|box-shadow|outline):/,choice+' has a visible selected state');
  }
});

test('quality and editing are named, initially collapsed disclosures with the capacity notice visible outside', () => {
  for(const [id,fields] of [['qualityDetails',['aacBitrate','mp3Bitrate','mp3Channels']],['editDetails',['trimMode','trimStart','trimEnd','gainMode']]]){
    const details=main.match(new RegExp('<details\\b([^>]*id="'+id+'"[^>]*)>([\\s\\S]*?)<\\/details>'));
    assert.ok(details,id);
    assert.doesNotMatch(details[1],/\bopen\b/);
    const summary=details[2].match(/<summary\b[\s\S]*?<\/summary>/);
    assert.ok(summary,id+' has a summary');
    assert.match(summary[0],/data-i18n="[^"]+"[^>]*>[^<]+/);
    for(const field of fields)assert.ok(details[2].includes('id="'+field+'"'),field);
  }
  assert.match(main,/<\/details>\s*<p\b[^>]*id="editAvailability"[^>]*>[\s\S]*?<\/p>\s*<details\b[^>]*id="editDetails"/);
});

test('the shared action dock contains progress, preview and a single primary action slot', () => {
  const dock=main.slice(main.indexOf('<section id="actionDock"'));
  assert.ok(dock.startsWith('<section id="actionDock"'));
  const slot=dock.match(/<div class="action-slot">([\s\S]*?)<\/div>/)[1];
  for(const id of ['extractButton','saveButton','cancelButton']){
    assert.equal(main.match(new RegExp('id="'+id+'"','g')).length,1,id);
    assert.ok(slot.includes('id="'+id+'"'),id+' in the shared slot');
  }
  for(const id of ['previousSaveButton','processingBox','resultFilename','resultRange','audioPreview','extractAgainButton']){
    assert.ok(dock.includes('id="'+id+'"'),id+' in the action dock');
  }
});

test('range choices are labeled native radios and the waveform comes before precise time entry',()=>{
  const options=main.match(/<fieldset\b[^>]*id="trimMode"[^>]*>([\s\S]*?)<\/fieldset>/);
  assert.ok(options,'range selection uses a fieldset');
  assert.match(options[1],/<legend\b[^>]*>[^<]+<\/legend>/);
  const names=[];
  for(const [id,value] of [['trimFull','full'],['trimRange','range']]){
    const control=options[1].match(new RegExp('<input\\b(?=[^>]*id="'+id+'")(?=[^>]*type="radio")(?=[^>]*value="'+value+'")[^>]*>'));
    assert.ok(control,id);
    assert.equal(/\bchecked\b/.test(control[0]),value==='full');
    names.push(control[0].match(/\bname="([^"]+)"/)[1]);
  }
  assert.equal(names[0],names[1],'keyboard arrows operate on one native radio group');
  const editor=main.slice(main.indexOf('id="timeFields"'),main.indexOf('id="gainMode"'));
  const order=['wavePlot','trimStart','waveMarkStart','trimEnd','waveMarkEnd'].map(id=>editor.indexOf('id="'+id+'"'));
  assert.ok(order.every((pos,i)=>pos>=0&&(!i||pos>order[i-1])),'time fields and mark buttons follow the waveform in reading order');
  for(const id of ['rangeLength','rangeReset','wavePlayText','waveLoopButton'])assert.ok(editor.includes('id="'+id+'"'),id);
  assert.match(editor,/<output\b(?=[^>]*id="rangeLength")(?=[^>]*for="trimStart trimEnd")[^>]*>/);
});
