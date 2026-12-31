const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const { gunzipSync } = require('node:zlib');

// Exercise the same embedded runner and the app's lossless PCM handoff without a browser.
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name));
const html = read('src/index.template.html').toString();
const glue = gunzipSync(read('vendor/ffmpeg/ffmpeg.js.gz')).toString();
const wasmBinary = gunzipSync(read('vendor/ffmpeg/ffmpeg.wasm.gz'));
const worker = { self: { location: { href: 'file:///ffmpeg.js' } }, URL, TextDecoder, TextEncoder,
  console, WebAssembly, setTimeout, clearTimeout, performance };
const createCore = vm.runInNewContext(glue + '\ncreateFFmpegCore;', worker);
const helpers = html.slice(html.indexOf('    const FLAC_BLOCK_FRAMES ='), html.indexOf('    function waveformPeaks('));
const api = vm.runInNewContext(helpers + '\n({ inspectWavePcm, editWavPcm16, makePcmEncodingInput, alignEditedM4a, alignShortEditedMp3 });', {
  Uint8Array, DataView, Blob, setTimeout, DOMException, abortError: () => new DOMException('Cancelled', 'AbortError')
});

function makeWave(frames, channels, rate = 44100) {
  const bytes = Buffer.alloc(44 + frames * channels * 2);
  bytes.write('RIFF'); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(channels, 22);
  bytes.writeUInt32LE(rate, 24); bytes.writeUInt32LE(rate * channels * 2, 28);
  bytes.writeUInt16LE(channels * 2, 32); bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36); bytes.writeUInt32LE(bytes.length - 44, 40);
  for (let i = 0; i < frames * channels; i++) bytes.writeInt16LE((i * 73 % 65536) - 32768, 44 + 2 * i);
  return bytes;
}

async function transcode(input, format, inputPath = '/clip.oga', channels = 2) {
  const core = await createCore({ wasmBinary, print() {} });
  core.FS.writeFile(inputPath, new Uint8Array(await input.arrayBuffer()));
  const output = '/encoded.' + format;
  const args = ['--input', inputPath, '--audio-stream', '0', '--transcode-format', format, '--output', output];
  if (format !== 'wav') args.push('--bitrate-kbps', '192');
  if (format === 'mp3') args.push('--channels', String(channels));
  assert.equal(core.callMain(args), 0);
  return Buffer.from(core.FS.readFile(output));
}

// Cross the one-, two-, and three-byte FLAC frame number boundaries.
for (const [channels, frames] of [[1, 1], [2, 22050], [1, 4096 * 2049 + 1]]) {
  test('embedded encoder recovers identical PCM samples: ' + channels + 'ch, ' + frames + ' frames', async () => {
    const source = makeWave(frames, channels);
    const input = await api.makePcmEncodingInput(api.inspectWavePcm(source));
    const decoded = await transcode(input, 'wav');
    const pcm = api.inspectWavePcm(decoded);
    assert.equal(pcm.frames, frames);
    assert.equal(pcm.channels, channels);
    assert.equal(pcm.rate, 44100);
    assert.deepEqual(decoded.subarray(pcm.pcm, pcm.pcm + frames * channels * 2), source.subarray(44));
  });
}
for (const format of ['mp3', 'm4a']) {
  test('embedded encoder accepts edited PCM for ' + format, async () => {
    const encoded = await transcode(await api.makePcmEncodingInput(api.inspectWavePcm(makeWave(22050, 2))), format);
    assert.ok(encoded.length > 200);
    if (format === 'm4a') assert.equal(encoded.toString('ascii', 4, 8), 'ftyp');
  });
}

test('a normalized stereo selection crosses chunk boundaries identically in WAV and the encoder input', async () => {
  const source = makeWave(160000, 2, 48000);
  const {frames, channels, pcm, rate, align} = api.inspectWavePcm(source);
  // Only the second chunk contains the selected peak. Ignore larger samples outside the range.
  for (let i = 12000; i < 156000; i++) {
    source.writeInt16LE(i % 8000, pcm + i * align);
    source.writeInt16LE(i === 82000 ? -12000 : -500, pcm + i * align + 2);
  }
  const preview = {blob:new Blob([source]), frames, channels, pcm, rate, align};
  const config = {start:0.25, end:3.25, gain:'normalize', maxBytes:1e7};
  const wave = await api.editWavPcm16(preview, config);
  const ogg = await api.editWavPcm16(preview, config, null, null, 'mp3');
  const expected = Buffer.from(await wave.blob.arrayBuffer()).subarray(44);
  const decoded = await transcode(ogg.blob, 'wav');
  const recovered = api.inspectWavePcm(decoded);
  assert.equal(recovered.frames, 144000);
  assert.equal(recovered.channels, 2);
  assert.equal(expected.readInt16LE(70000 * align + 2), Math.round(-32767 * 10 ** (-1 / 20)));
  assert.deepEqual(decoded.subarray(recovered.pcm), expected);
});

for (const [channels, rate, frames, outputRate, outputFrames] of [
  [1, 44100, 1, 44100, 1],
  [2, 44100, 22050, 44100, 22050],
  [1, 192000, 1, 96000, 1],
  [2, 192000, 44, 96000, 22],
  [1, 192000, 4411, 96000, 2206]
]) {
  test('edited M4A plays the selected interval at ' + rate + ' Hz, ' + frames + ' input frames', async () => {
    const {blob: input} = await api.editWavPcm16(makeWave(frames, channels, rate),
      { start: 0, throughTrackEnd: true, gain: 'none', maxBytes: 1e7 }, null, null, 'm4a');
    const encoded = await transcode(input, 'm4a');
    const edited = api.alignEditedM4a(encoded, frames / rate);
    const decoded = api.inspectWavePcm(await transcode(new Blob([edited]), 'wav', '/clip.m4a'));
    assert.equal(decoded.rate, outputRate);
    assert.equal(decoded.channels, channels);
    assert.equal(decoded.frames, outputFrames);
  });
}

test('M4A presentation duration uses the movie timescale while priming uses the media timescale', async () => {
  const encoded = await transcode(await api.makePcmEncodingInput(api.inspectWavePcm(makeWave(22072, 1))), 'm4a');
  const payload = name => {
    const offset = encoded.lastIndexOf(name);
    assert.ok(offset > 0, 'pinned encoder produced ' + name);
    return offset + 4;
  };
  const movie = payload('mvhd'), track = payload('tkhd'), media = payload('mdhd'), edit = payload('elst');
  // 22,072 samples take 500.4989 ms. Force the common 1 kHz movie time base.
  encoded.writeUInt32BE(1000, movie + 12);
  api.alignEditedM4a(encoded, 22072 / 44100);
  assert.equal(encoded.readUInt32BE(movie + 16), 500);
  assert.equal(encoded.readUInt32BE(track + 20), 500);
  assert.equal(encoded.readUInt32BE(edit + 8), 500);
  assert.equal(encoded.readInt32BE(edit + 12), 1024);
  assert.equal(encoded.readUInt32BE(media + 16), 23096);
});

for (const [rate, frames, channels, outputRate, outputFrames] of [
  [192000, 1, 1, 48000, 1],
  [192000, 44, 2, 48000, 11],
  [44100, 44, 1, 44100, 44],
  [8000, 31, 2, 8000, 31]
]) {
  test('edited MP3 plays ' + outputFrames + ' samples at ' + outputRate + ' Hz in ' + channels + ' channels', async () => {
    const {blob: input} = await api.editWavPcm16(makeWave(frames, channels, rate),
      { start: 0, throughTrackEnd: true, gain: 'none', maxBytes: 1e7 }, null, null, 'mp3');
    const encoded = await transcode(input, 'mp3', '/clip.oga', channels);
    const edited = api.alignShortEditedMp3(encoded, frames / rate);
    const pcm = api.inspectWavePcm(await transcode(new Blob([edited]), 'wav', '/clip.mp3'));
    assert.equal(pcm.rate, outputRate);
    assert.equal(pcm.channels, channels);
    assert.equal(pcm.frames, outputFrames);
  });
}
