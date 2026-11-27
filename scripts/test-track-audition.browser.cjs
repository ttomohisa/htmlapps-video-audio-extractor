'use strict';
// The checked-in Matroska fixture has a 440 Hz Opus track, an 880 Hz FLAC
// track, and a black video. All media is synthetic; no network is required.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function main() {
  const fixtures = path.resolve(__dirname, '../tests/fixtures');
  let browser;
  try {
    const multi = path.join(fixtures, 'two-tones.mkv'), single = path.join(fixtures, 'tone.webm');
    browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 390, height: 844 } });
    const errors = [], externalRequests = [];
    page.on('pageerror', error => errors.push(String(error)));
    page.on('request', request => {
      if (/^https?:/.test(request.url())) externalRequests.push(request.url());
    });
    // Keep access to the generated local audio while its real object URL is live.
    await page.addInitScript(() => {
      // Exercise a browser that can play Opus directly and needs a fallback for FLAC.
      const canPlay = HTMLMediaElement.prototype.canPlayType;
      HTMLMediaElement.prototype.canPlayType = function(type) {
        return /flac/i.test(type) ? '' : canPlay.call(this, type);
      };
      const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL);
      window.previewBlobs = new Map();
      URL.createObjectURL = blob => {
        const url = create(blob);
        if (blob.type.startsWith('audio/')) window.previewBlobs.set(url, blob);
        return url;
      };
      URL.revokeObjectURL = url => { window.previewBlobs.delete(url); revoke(url); };
    });
    await page.goto(pathToFileURL(path.resolve(process.argv[2] || 'dist/index.html')).href);
    const rows = page.locator('#trackList [data-audition-track]');
    const playing = () => page.waitForFunction(() => {
      const audio = document.querySelector('#trackAuditionPlayer audio');
      return audio && !audio.paused && audio.readyState >= 2;
    });
    const player = page.locator('#trackAuditionPlayer audio');
    const pitch = () => player.evaluate(async audio => {
      const blob = window.previewBlobs.get(audio.currentSrc), context = new AudioContext();
      try {
        const decoded = await context.decodeAudioData(await blob.arrayBuffer());
        const samples = decoded.getChannelData(0);
        let count = 0;
        for (let i = decoded.sampleRate; i < 2 * decoded.sampleRate; i++) {
          if (samples[i - 1] < 0 && samples[i] >= 0) count++;
        }
        return count;
      } finally { await context.close(); }
    });
    await page.locator('#fileInput').setInputFiles(multi);
    await page.waitForFunction(() => document.querySelectorAll('input[name="audioTrack"]').length === 2);
    assert.equal(await rows.count(), 2, 'each audio track has its own audition');
    await rows.first().click();
    await playing();
    assert.ok(Math.abs(await pitch() - 440) < 4, 'first track contains the 440 Hz tone');
    assert.match(await player.evaluate(audio => window.previewBlobs.get(audio.currentSrc).type), /ogg|opus/);
    await player.evaluate(audio => { audio.pause(); audio.currentTime = 2.5; });
    await rows.last().click();
    await playing();
    const position = await player.evaluate(audio => audio.currentTime);
    assert.ok(position >= 2.48 && position < 3.5, `second track resumes at comparison time (${position})`);
    assert.ok(Math.abs(await pitch() - 880) < 4, 'second track contains the 880 Hz tone');
    assert.match(await player.evaluate(audio => window.previewBlobs.get(audio.currentSrc).type), /mpeg|mp3/);
    assert.equal(await page.locator('input[name="audioTrack"]').first().isChecked(), true);
    assert.equal(await page.evaluate(() => window.previewBlobs.size), 1, 'only the active sample remains');
    const radios = page.locator('input[name="audioTrack"]');
    await radios.first().focus();
    await page.keyboard.press('ArrowDown');
    assert.ok(await radios.last().isChecked(), 'arrow keys change the output track');
    assert.ok(await radios.last().evaluate(input => input === document.activeElement), 'track selection retains keyboard focus');
    assert.equal(await player.count(), 0, 'selecting an output track stops the audition');
    await page.evaluate(() => {
      const buttons = document.querySelectorAll('[data-audition-track]');
      buttons[0].click(); buttons[1].click(); buttons[1].click();
    });
    await page.locator('.mobile-tab[data-page="format"]').click();
    await page.locator('#extractButton').click();
    await page.locator('#resultCard.show').waitFor({ state: 'visible' });
    assert.equal(await player.count(), 0, 'cancelled preparation cannot restart over an export');
    await page.locator('.mobile-tab[data-page="audio"]').click();
    await page.locator('#languageButton').click();
    assert.match(await rows.first().innerText(), /試聴/);
    await rows.first().click();
    await playing();
    await page.locator('.mobile-tab[data-page="video"]').click();
    assert.equal(await player.count(), 0, 'leaving the audio tab stops playback');
    await page.locator('.mobile-tab[data-page="audio"]').click();
    await rows.first().click();
    await playing();
    await page.locator('#fileInput').setInputFiles(single);
    await page.locator('#confirmOk').click();
    await page.waitForFunction(() => !document.querySelector('#singleTrackNote').hidden);
    assert.equal(await rows.count(), 0, 'one-track videos have no comparison controls');
    assert.equal(await player.count(), 0, 'source replacement stops the active player');
    assert.equal(await page.evaluate(() => window.previewBlobs.size), 0, 'source replacement releases all audio URLs');
    assert.deepEqual(errors, []);
    assert.deepEqual(externalRequests, []);
    console.log('PASS multi-track audition, timestamp, distinct tones, cancellation and cleanup');
  } finally {
    await browser?.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
