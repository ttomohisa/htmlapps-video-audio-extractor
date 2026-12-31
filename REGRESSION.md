# Video Audio Extractor regression checklist

## v1.2.3 inspection and editing (2026-12-31)

Checked on Linux with Playwright 1.58.2. The browser runs used generated tones and the repository fixtures.

- [x] Hold both gzip streams open on first selection, cancel with Enter, check focus and retry in Chromium, Firefox and WebKit over local HTTP. Verify both streams are cancelled. Repeat with touch in Chromium. The Node tests also delay runner initialization and check that a later completion cannot replace a new runner.
- [x] Check Help and confirmations for 44 × 44 px Close targets. At 1280 × 900, open the single-track range editor and check both time fields and playhead actions above the action bar. Check Japanese and English, including 320 px portrait and short landscape layouts.
- [x] Open both standalone variants offline in Chromium 145 and Firefox 146. Save a normalized 1.25 s WAV with a Japanese filename and check the RIFF data length. Check for external requests, console errors and restored file data after reload. Repeat over local HTTP in those engines and WebKit 26.
- [x] With the keyboard in Chromium, open and close Help, choose a file, rename, extract and save. Check the downloaded Opus codec and duration with ffprobe. Repeat for both HTML variants at 360 px in Japanese and 1280 px in English.
- [x] Check 48 kHz stereo tracks in Chromium. A six-minute track exceeds the 128 MiB editing budget at 560 px. On desktop, cancel normalization, compare the previous WAV byte for byte and retry as MP3. An eleven-minute track fits at 128 kbps MP3 but exceeds 256 MiB at 320 kbps. A fifteen-minute track still exports in full as FLAC when editing is unavailable.
- [x] Verify a 192 kHz stereo clip as WAV (192 kHz), M4A (96 kHz) and MP3 (48 kHz). Check MPEG-TS and a four-second MP4 padded with a 3 GiB free box. The latter exercises input size and WORKERFS access. Sustained decoding of a multi-gigabyte recording remains untested.
- [x] Reproduce the local WebKit limitation on the previous and current builds. In Linux Playwright WebKit the worker starts, then a synchronous Blob read fails with `NotReadableError` on `file://`. Check the new Japanese and English recovery text. The browser itself logs a Blob load error on this path.
- [ ] Verify native Safari and physical iOS and Android devices, including the system keyboard, safe areas and memory use with long recordings. The estimates above cover application audio buffers. Total browser memory use varies by device and browser.

## v1.2.0 release browser checks

Windows Chrome, Edge and Firefox completed the main flow on both standalone HTML variants. In Windows Playwright WebKit, local `file://` inspection of valid WebM and MP4 files failed when starting the FFmpeg Blob worker. The same failure occurred with the previous public build. Native Safari and physical iOS/Android device checks remain open.

## v1.2.0 range editor and action bar

- [x] On desktop Chrome at narrow and wide viewport sizes, select a range, type a fractional boundary, and check the selection length, the highlighted waveform and the downloaded clip. Both Japanese and English labels were exercised.
- [x] Use touch input to move the two handles independently on a 10 ms selection. Check that reopening the edit controls after extraction restores their availability.
- [x] Play from the selected start, pause at the selection end, and repeat an interior interval and the final part of a track. Verify pause, range edits and source replacement stop obsolete playback.
- [x] Reset both bounds before decoding completes. Check that range mode stays selected, the length is restored and invalid intervals remain blocked.
- [x] Switch output formats and advance from extraction to saving with an expanded editor. Check the inset action bar at widths of 320, 390 and 1360 pixels and the scrollable result on a short landscape viewport.
- [ ] Check the system keyboard and bottom safe area on physical iOS and Android devices.

## v1.2.0 single workspace

Checked in desktop Chrome at desktop and emulated phone widths on 2026-11-29.

- [x] At desktop and 320 px phone widths, open a single-track video. Check its filename and track count, then choose a format in the same workspace. The track-selection controls appear only after loading a multi-track video.
- [x] Select each available format with a keyboard. Confirm one radio is checked and the visible description matches it. Open the quality settings and verify that the fields match the format.
- [x] Verify that quality and time/volume settings start folded. Change a bitrate, time range or gain, then close and reopen the settings. Inspect an over-budget track and confirm the reason is visible while the settings are closed.
- [x] Extract and save through the same action area on desktop and phone. Inspect the preparing, processing and completed states. During processing, check that Cancel is reachable. After completion, confirm the save button names the format.
- [x] Change the next filename or format after success. Check that the primary action offers a new extraction and that the previous file can still be saved with its original name. Cancel or fail the new extraction and check the previous file again.
- [ ] On physical iOS and Android devices, check the bottom safe area and the on-screen keyboard with editing controls open.

## v1.2.0 track comparison and edited exports

The following results were recorded before the single-workspace change.

- [x] Compare 440 Hz Opus and 880 Hz FLAC tracks at 2.5 seconds in Chrome. Verify the decoded pitch, MP3 playback fallback, independent extraction selection, rapid cancellation, source replacement and release of old preview URLs on both standalone builds.
- [x] Check the capacity notice with 18-minute and 32-minute stereo 48 kHz videos at desktop and phone widths. Extract the complete 32-minute track when its PCM estimate exceeds the editing limit.
- [x] Enable editing from stream copy, MP3 and M4A. The format and capacity unit tests cover temporary WAV selection, restoration, resizing, bitrate estimates and invalid intervals.
- [x] Download and decode trimmed WAV, MP3 and M4A with the embedded encoder and Chrome. The browser checks cover fractional duration, bitrate, MP3 mono output and the captured filename and interval. The codec tests also cover PCM identity and AAC priming.
- [x] Change the filename and settings after a successful export. Exercise language changes, cancellation and failed retries in the result and filename test suites.
- [x] Open the readable and self-extract HTML under `file://` and check Japanese and English layouts and external runtime requests in Chrome.
- [ ] Repeat track comparison and edited downloads on physical iOS and Android devices.

## v1.1.0 release-candidate deep review (2026-11-21)

Earlier release records below describe the layouts and checks in those versions.

Automated checks:

- [x] Stream-copy Opus, waveform-generated and peak-normalized PCM16 WAV, and *real* MP3/M4A transcoding from the selected input verified through browser decode and downloaded output on readable and self-extract single-HTML builds.
- [x] Cached WAV editing removes indeterminate progress and finishes at 100%, clearing busy-state ARIA when complete.
- [x] Silent audio normalization keeps samples silent; +6 dB amplification clamps to PCM16 bounds rather than wrapping.
- [x] Malformed and over-budget PCM WAV input is rejected, and aborted PCM processing exits without output.
- [x] Cancelling a waveform preparation, retrying it, and replacing the source before an old waveform completes cannot commit stale audio.
- [x] Existing privacy/network/CSP, filename, error-state, localization, source-duration, 8px-spacing and help-dialog checks are still part of the source, readable, root and self-extract builds.

Manual / release follow-up:

- [ ] Physically test iOS Safari and Android Chrome (touch/seek/playback and longer real recordings), not covered by desktop Chromium simulation.
- [x] The published v1.1.0 release contains `index.html` and `index.self-extract.html`. [v1.1.0 assets](https://github.com/ttomohisa/htmlapps-video-audio-extractor/releases/tag/v1.1.0)


## v1.1.0 balanced intro, icon and simplified Help

- [x] Introductory text begins with 8px top spacing on PC/mobile instead of zero padding; remains hidden after source selection on mobile.
- [x] Download-tray icon remains visible at 40px, with no icon background, border or shadow; drop-area outline stays in place.
- [x] Help Basics has three concise bilingual steps. Source/no-audio and preview-save caveats remain documented in Supported scope.
- [x] Browser test covers page geometry, icon styling and full Help reachability at narrow widths.

## v1.1.0 simplified range and waveform UX

- [x] A loaded source presets End to the selected audio track's duration; on a different track the default updates.
- [x] Choosing Set a time range immediately starts waveform preparation, without a separate Show waveform step; a retry control is reserved for failed or canceled loading.
- [x] The preview's decoded duration replaces the untouched initial End, but manually selected end markers and typed times are preserved.
- [x] No obsolete waveform/time hint remains in Japanese/English, and the intro uses a balanced 8px top gap on PC/mobile.

## v1.1.0 waveform-assisted selection

Automated checks:
- [x] PCM peaks are drawn from decoded WAV and can be played in the browser.
- [x] Play/pause, seeking, playhead start/end actions and keyboard-adjustable range markers work together with manual time fields.
- [x] A decoded WAV preview can be reused for the final WAV without a second FFmpeg invocation.
- [x] Changing the source revokes the preview Blob URL and clears the cache.
- [x] Japanese/English and narrow-mobile tests cover the new controls.

Manual follow-up:
- [ ] Test real Android/iPhone touch-drag, speaker output and iOS Safari audio restrictions.
- [ ] Test unsupported browser-native video codecs with the WAV preview path.

## v1.1.0 local time-range and gain/peak normalization

Automated checks:

- [x] Parse seconds, m:ss, h:mm:ss, fractions; reject malformed or reversed/empty ranges.
- [x] Generate valid PCM16 WAV after sample-accurate range slicing and a fixed gain change; preserve original source samples.
- [x] Peak-normalize a synthetic PCM waveform to approximately -1 dBFS without clipping/silence division errors.
- [x] Enforce known source duration, mono/stereo input and size cap before editing.
- [x] Switch editing output to WAV and disable stream-copy/M4A/MP3 only while edits are active.
- [x] Run actual local Chromium WAV trim/normalize/save smoke on the embedded runtime, verify RIFF/WAVE header, decoded output length, no external runtime requests, and retain existing plain Opus extraction.

Manual follow-up:

- [ ] Android and iOS phones: test duration validation, keyboard, navigation, memory warning, cancel and large input.
- [ ] Real music and speech: verify fixed gain/clipping, peak normalization and very short segments.
- [ ] Long recordings and multichannel formats: verify graceful documented rejection.



## v1.0.5 grouped encoding and estimated size

- [x] Keep `methodSummary` and `outputEstimate` together in the same `output-facts` group, separate from the filename input, before Extract audio.
- [x] Desktop/mobile layout presents both facts horizontally when room permits, including 320px and long Japanese/English labels, without horizontal scrolling.
- [x] Existing estimates remain dynamic when changing MP3/WAV output settings; hide missing estimate without orphaned dividers.
- [x] Cover original, readable and self-extract standalone variants in the synthetic tests and Chromium checks.


## v1.0.5 simplified filename row and summary inset

- [x] Removed the redundant filename reset button and helper text on PC/mobile; name editing, automatic initial names, and completed-result protection are retained.
- [x] Four audio metadata items have 16px left/right text insets on PC/mobile, including the 2-column mobile grid.
- [x] New browser and synthetic-DOM tests cover the removed controls, inset, filename editing, processing lock, and retry.

## v1.0.5 compact intro spacing

- [x] Mobile Chromium verifies that the introductory copy is within 16px of the header and the first workflow panel (8px design spacing, with text bounding-box tolerance).
- [x] Keep the explanatory copy visible before file selection and fully hide the intro after accepting a video.

## v1.0.5 eight-point spacing and quiet cards

Automated source/build regression:

- [x] Every authored CSS padding, margin and gap value is on the 8px spacing grid, including responsive overrides, except browser-controlled safe-area insets (not fixed pixel values).
- [x] No visible h1 remains in the intro; a visually hidden semantic h1 is retained for accessibility.
- [x] The main panels have a subtle single border, no shadow, and 8px corners; selected track and format states remain visible.
- [x] The entire introductory area is removed from the mobile workflow after a video is accepted.

Manual layout review:

- [ ] Inspect PC and smartphone screenshots for rhythm of space, subdued card appearance, and appropriate hierarchy without the hero heading.

## v1.0.5 UI and release integration

Automated Chromium smoke (including 320px, 360px, 390px, tablet-width and desktop; both UI languages):

- [x] Tray/down-arrow SVG matches the PDF Fill & Sign reference shape.
- [x] Local-processing badge is invisible at the mobile page-tab breakpoint but remains visible on desktop.
- [x] The introductory description is visible before selecting a file and becomes hidden on mobile once video selection is accepted.
- [x] Help contains audio-selection, conversion and saving guidance rather than dialog-closing implementation instructions.
- [x] Updated panels, mobile navigation, Help dialogs and long-language layouts retain the existing geometry/overflow checks.

Manual release checks:

- [ ] Review actual desktop and mobile screenshots for overly nested boxes, selected states, touch area and contrast.
- [ ] Verify the readable/self-extract standalone HTML attachments after PR merge.
- The v1.1.0 tag and both HTML assets are published. [v1.1.0 release](https://github.com/ttomohisa/htmlapps-video-audio-extractor/releases/tag/v1.1.0)


## v1.0.5 preview, localization and settings

Automated (source, readable build, root copy and restored self-extract):

- [x] Re-rendering result, switching language and saving do not reload the active audio source or reset the playback position in the synthetic DOM harness.
- [x] Unsupported-preview warning remains hidden/visible as appropriate and changes language with the UI.
- [x] Source errors, processing errors and cancellation notices follow language changes.
- [x] Selected-track duration takes priority over container duration; loaded audio metadata can correct the result duration.
- [x] Processing snapshots the filename and MP3 bitrate/channel choice before asynchronous setup; editable settings are disabled during preparation and processing.

Manual follow-up (not represented by synthetic tests):

- [ ] Desktop Chrome/Edge: play extracted audio, toggle language and request save while playback continues; verify elapsed position is unchanged.
- [ ] Mobile Android Chrome: verify unsupported-preview warning, error-language switching, and result playback controls.
- [ ] Multi-audio video with a shorter selected track: verify result duration and estimated size in M4A/MP3/WAV and stream-copy modes.
- [ ] Long MP3/M4A transcode: verify controls lock during preparation/processing, cancel/retry restores controls and prior result, and source replacement remains possible.
- [ ] Direct `file://` opening of both generated variants and DevTools network capture (no runtime external requests).


## v0.3.0 automated / fixture coverage

The dedicated Builder profile browser smoke test covers:

- MP4 containing AAC: inspect and AAC -> M4A stream copy;
- WebM containing Opus: inspect and Opus -> OPUS stream copy;
- ALAC: inspect and ALAC -> M4A stream copy;
- MP3: inspect and MP3 -> MP3 stream copy;
- Vorbis: inspect and Vorbis -> OGG stream copy;
- FLAC: inspect and FLAC -> FLAC stream copy;
- MKV with three audio tracks: track inventory, language/title/default metadata, selected-track extraction;
- MPEG-TS containing AAC: inspect, ADTS parameter recovery, timestamp handling, `aac_adtstoasc`, M4A output;
- video-only input: zero-audio inventory;
- selected Opus track → AAC/M4A at 192 kbps, then re-inspection as AAC;
- selected AAC track → PCM16/WAV, then re-inspection as `pcm_s16le`.

## App checks for v0.3.0

- [ ] `build-standalone.bat` succeeds on Windows PowerShell.
- [ ] `dist/index.html` opens directly with `file://` in current Chrome.
- [ ] `dist/index.html` opens directly with `file://` in current Edge.
- [ ] MP4 + AAC produces an M4A file that plays after saving.
- [ ] WebM + Opus produces an OPUS file that plays after saving.
- [ ] A video containing ALAC produces an M4A file.
- [ ] A video containing MP3 produces an MP3 file.
- [ ] A video containing Vorbis produces an OGG file.
- [ ] A video containing FLAC produces a FLAC file.
- [ ] M4A conversion works at 128 / 192 / 256 kbps and defaults to 192 kbps.
- [ ] WAV conversion produces PCM 16-bit output and preserves source sample rate / channel layout where supported.
- [ ] Switching between Original / M4A / WAV updates extension, size estimate, and processing summary without stale values.
- [ ] Multiple audio tracks show useful title/language/default labels without normal-UI stream numbers.
- [ ] Switching tracks updates codec / bitrate / sample rate / channel details.
- [ ] Unsupported copy codec does not guess an unchanged format; M4A/WAV remain available only when the Builder reports transcode support.
- [ ] Video without audio shows the friendly no-audio state.
- [ ] Audio-only input stops with the audio-file message.
- [ ] Cancel terminates the active Worker and leaves the selected video/settings available.
- [ ] Reprocessing cancellation preserves the previous completed result.
- [ ] Replacing a source with an unsaved result asks for confirmation.
- [ ] Replacing a source after saving does not ask unnecessarily.
- [ ] Long filenames wrap without horizontal scrolling.
- [ ] Output basename sanitizes Windows-invalid characters and keeps extension outside the editable field.
- [ ] Japanese / English switching preserves the selected source, settings and completed result.
- [ ] 320 px smartphone width has no horizontal scrolling or overlapped bottom tabs.
- [ ] Result tab remains disabled until a valid output exists.
- [ ] Save button clearly includes the output format.
- [ ] No runtime request occurs with DevTools Network open.
- [ ] Source video is mounted via WORKERFS and is not read through `File.arrayBuffer()`.
- [ ] `connect-src 'none'` remains in the generated HTML.

## MP3 / LAME v0.4.0

- MP3 format appears only when the embedded Builder manifest advertises MP3 transcoding.
- 128 / 192 / 256 / 320 kbps are available; default is 192 kbps.
- Mono and stereo output are selectable.
- A source with more than two channels shows the MP3 channel-reduction warning.
- The generated filename extension switches to `.mp3`.
- Output estimate uses the selected MP3 bitrate.
- The runtime receives `bitrateKbps` and `channels` only for MP3.
- Builder import/package checks reject an artifact without `mp3Encoder: libmp3lame`, the complete bitrate matrix, or mono/stereo capability.
- Existing stream-copy, M4A, WAV, cancellation, result preservation, language switching, and mobile tabs remain unchanged.

## v0.5.0 result / error states

- Processing failure with no prior result enables the Result step and shows a user-facing failure message.
- Processing failure with a prior completed result keeps that result playable/saveable and shows that the previous result was preserved.
- Cancelling a new processing run follows the same preservation rule and leaves an explicit cancellation state.
- “Back to settings” returns to Format; “Try again” reruns when the current settings are valid.
- Result shows “not saved” before download and “saved” after download.
- Saving uses the filename captured when the result was created.
- Technical diagnostics remain collapsed by default and do not expose raw runtime details unless expanded.

## v0.6.0 mobile / accessibility

- [ ] 320 px viewport has no horizontal scrolling.
- [ ] Sticky header and fixed mobile tabs do not cover the active panel.
- [ ] Bottom navigation respects left / right / bottom safe-area insets.
- [ ] Buttons, selects, icon buttons, workflow tabs, and expandable summaries provide at least 44 px touch targets.
- [ ] Mobile workflow tabs support ArrowLeft / ArrowRight / Home / End across enabled steps.
- [ ] Automatic mobile transitions move focus to the new step heading.
- [ ] Unavailable Audio / Format / Result panels are inert and cannot receive keyboard focus.
- [ ] Inspection status, source errors, processing progress, cancellation/failure, completion, and save toasts are exposed to assistive technology without duplicate announcements.
- [ ] Progress switches from indeterminate text to aria-valuenow / aria-valuetext when reliable percentage data becomes available.
- [ ] Help and confirmation dialogs keep focus inside the dialog and restore focus to their opener after closing.
- [ ] Long filenames wrap without pushing the source card wider than the viewport.
- [ ] Japanese / English switching updates accessible labels for the workflow, audio preview, processing progress, and language button.

## v0.7.0 robustness / repeated-use

- [ ] Starting extraction twice cannot create two concurrent runs.
- [ ] Cancelling during runtime preparation is reported as cancellation, not failure.
- [ ] Replacing the source while extraction is running aborts the old Worker and the old catch/result cannot overwrite the new source state.
- [ ] Replacing the source while inspection is running ignores the old inspection completion/error.
- [ ] A failed/cancelled retry preserves the previous completed result and its Blob URL.
- [ ] A successful retry revokes the previous result Blob URL only after the new result is ready.
- [ ] Replacing a completed result detaches the `<audio>` preview before revoking the old URL.
- [ ] Output Worker Uint8Array references are cleared after creating the result Blob.
- [ ] Real page unload aborts active work, revokes the result URL and disposes/nulls the runner.
- [ ] BFCache `pagehide.persisted` does not dispose the runner or revoke the current result URL.
- [ ] After a browser download is requested, the UI says download/save was started rather than guaranteeing disk persistence.
- [ ] Japanese result/error/cancellation/save-state text never falls back to English.

## v0.8.0 privacy / offline / bilingual

- [ ] `connect-src 'none'` is present in normal and self-extract HTML.
- [ ] Runtime source contains no `fetch`, XMLHttpRequest, WebSocket, EventSource, sendBeacon, CDN URL, API URL, analytics, or update-check request.
- [ ] Direct `file://` opening works in supported Chrome / Edge without runtime network access.
- [ ] LocalStorage keys are limited to language, last output format, AAC bitrate, MP3 bitrate, and MP3 channel preference.
- [ ] Video/audio bytes, filename/history, generated result bytes, Blob URLs, and track metadata are never written to LocalStorage.
- [ ] Reload restores the five allowed lightweight preferences only.
- [ ] Selecting a different source/track does not silently replace the saved MP3 mono/stereo preference.
- [ ] Japanese and English translation dictionaries have identical key sets.
- [ ] Switching language updates dynamic errors, audio summary labels, privacy/offline help, accessible labels, and result state without reloading.
- [ ] Help accurately states what is stored locally and that input/output media are not uploaded.
- [ ] Normal and self-extract HTML restore to byte-identical application content.

## v0.9.0 release candidate

### Automated / source-build contract

- [x] App version and visible badge/help scope are v0.9.0 RC.
- [x] Desktop Result actions use `navigateToStep('format')`; they no longer call the mobile-only page switch directly.
- [x] Mobile Result actions still return to the Format step.
- [x] `video-audio-extractor.html` is generated at repository root and must be byte-identical to `dist/index.html`.
- [x] favicon and upper-left app icon are generated from the same canonical `assets/favicon.svg`.
- [x] `connect-src 'none'`, `wasm-unsafe-eval`, WORKERFS, the five-key LocalStorage boundary, and the v0.4 Builder capability contract remain enforced.
- [x] Normal/self-extract payload restoration is byte-identical.

### Manual RC checks before v1.0.0

- [ ] Current Chrome on Windows: choose a video, process it, then press **設定を変えてもう一度 / Change settings and extract again** and confirm the Format section is visibly scrolled/focused.
- [ ] Current Edge on Windows: repeat the desktop result-to-Format check.
- [ ] Mobile/narrow view: the same action switches from Result to Format without horizontal scrolling or fixed-UI overlap.
- [ ] Japanese and English complete flows.
- [ ] `file://` opening for `video-audio-extractor.html`, `dist/index.html`, and `dist/index.self-extract.html`.
- [ ] Representative stream copy: AAC→M4A, Opus→OPUS, MP3→MP3, FLAC→FLAC.
- [ ] Representative conversion: M4A 192 kbps, MP3 192 kbps stereo + one mono case, WAV PCM16.
- [ ] Multiple audio tracks, no-audio video, and audio-only input.
- [ ] Cancel during preparation/processing; retry; source replacement during processing; unsaved-result confirmation.
- [ ] DevTools Network stays empty after initial HTML load during inspect/process/preview/save.
- [ ] Console has no unexpected errors during the complete flow.
- [ ] Fresh `assets/screenshot.png`, `assets/screenshot-en.png`, and `assets/screenshot-mobile.png` are captured from the v0.9 RC UI.
- [x] Builder v1.10.0 Release asset exists for `video-audio-extractor`; provenance pins tag `v1.10.0`, release commit, asset ID, byte count, SHA-256, BUILDINFO checksum, and corresponding-source checksum, with `developmentOnly: false`.

## v1.0.0 stable release

### Automated / packaging checks

- [x] App metadata and visible version badge are v1.0.0.
- [x] Help text contains stable supported-scope wording and no release-candidate wording.
- [x] Production FFmpeg provenance remains pinned to Builder v1.10.0, exact Release asset name/size/SHA-256, release commit, BUILDINFO checksum, and corresponding-source checksum.
- [x] `developmentOnly` is false for the production FFmpeg provenance.
- [x] `video-audio-extractor.html` is byte-identical to `dist/index.html`.
- [x] Normal/self-extract payload restoration is byte-identical.
- [x] `connect-src 'none'`, `wasm-unsafe-eval`, WORKERFS, and the five-key LocalStorage boundary remain present.
- [x] Fresh `assets/screenshot.png`, `assets/screenshot-en.png`, and `assets/screenshot-mobile.png` are captured from the v1.0.0 UI.
- [x] Headless Chromium smoke: AAC MP4 inspection, AAC→M4A stream copy, MP3 192 kbps stereo conversion, download creation, result→Format navigation, no-audio video, audio-only input, and no runtime HTTP(S) request all pass with no console error.
- [x] Host `ffprobe` confirms the browser-produced M4A contains AAC and the browser-produced MP3 contains MP3 audio.

### Manual release smoke checks

- [ ] Windows Chrome: complete one extraction and confirm **設定を変えてもう一度 / Change settings and extract again** returns to the Format section.
- [ ] Windows Edge: repeat the desktop result-to-Format flow.
- [ ] Smartphone or narrow viewport: complete the Video → Audio → Format → Result flow without horizontal scrolling or fixed-UI overlap.
- [ ] Japanese and English complete flows with representative stream-copy and conversion outputs.
- [ ] Direct `file://` opening of `video-audio-extractor.html`, `dist/index.html`, and `dist/index.self-extract.html`.
- [ ] DevTools Network remains empty after initial document load during inspect/process/preview/save.
- [ ] Console shows no unexpected errors during the complete flow.


## Next-run filename and dotted-name regressions

`node scripts/test-output-filename.cjs [HTML path]` executes application functions and event bindings in a synthetic Node VM harness. With no path it tests `src/index.template.html`; the repository checker also runs readable, root, and restored self-extract output. It does not run a browser, decode media, or establish visual accessibility.

Automated coverage:
- Default multi-dot source names and custom dotted names survive repeated blur/extract/save.
- Source selection fills the basename with the source stem plus `-audio`; the separate reset button and helper text are absent in both languages.
- The filename field is editable before extraction, locked during preparation/processing, and unlocked after cancel, success, or failure.
- Editing a next-run name leaves the completed result's filename and URL intact; successful retry uses the edited draft and revokes only the superseded URL.
- Path/control/invalid characters, empty/all-dot input, reserved device names with dot suffixes, Unicode and truncation boundaries stay safe and idempotent.
- Actual selected stream index, WORKERFS, copy/M4A/MP3/WAV arguments, CSP and five-key preferences remain unchanged.

Manual follow-up, not claimed by the automated suite:
- [ ] Filename field focus, input, and automatic source-based initial value with keyboard navigation.
- [ ] Japanese/English at desktop and 320 px widths, including long output names and metadata text inset.
- [ ] Real media extraction/download in all output modes and direct `file://` use in supported browsers.
