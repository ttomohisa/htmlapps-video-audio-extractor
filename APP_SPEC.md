# Video Audio Extractor — APP_SPEC

This file is the product contract for `ttomohisa/htmlapps-video-audio-extractor`.
The user-provided formal specification dated 2026-09-29 is authoritative. Browser Kitty Guide and the current htmlapps-template apply where this file is silent.

## 1. Product identity

- **Japanese name:** 動画から音声抽出
- **English name:** Video Audio Extractor
- **Repository:** `ttomohisa/htmlapps-video-audio-extractor`
- **Development version:** `0.1.0`
- **First stable release:** `1.0.0`
- **Current version:** `1.2.3`
- **Base template:** htmlapps-template v1.3.0 or newer current template at development start
- **FFmpeg base:** `ttomohisa/htmlapps-ffmpeg-wasm-builder`
- **Builder profile:** `video-audio-extractor`
- **Release artifacts:** `dist/index.html` and `dist/index.self-extract.html`

## 2. Purpose and scope

Extract audio contained in a video file entirely in the browser. The primary tasks are:

1. extract one selected audio stream without decoding/re-encoding when a tested safe container mapping exists;
2. convert one selected audio stream to MP3, M4A/AAC, or WAV.

Choose a video, compare tracks if needed, select a save method and optional edits, then extract and save one track. Time-range extraction, gain and peak normalization operate on local PCM samples. Edited audio can be saved as WAV, MP3 or M4A.

Primary users include people extracting audio from phone videos, meetings, lectures, interviews, podcast/source material, multi-audio MP4/MOV/MKV files, and videos whose picture cannot be played natively by the browser.

Codec expertise is not assumed.

## v1.2.0 — Comparing audio tracks

- For multi-track input, each track has a **Listen / 試聴** action separate from selection for extraction. Start a preview on demand. Use one player and carry its playback position when switching tracks so the listener can compare the same passage.
- Prepare the track locally using an available copy or conversion path. Limit temporary preview data, cancel obsolete preparation, stop previous playback and release its Blob URL. An unavailable preview leaves ordinary track selection and extraction usable.

## v1.1.0 — Compact introductory spacing, file picker and Help

- Retain an 8px gap above the introductory paragraph on desktop and mobile: removing all top space makes the copy appear cramped. Keep the current mobile behavior hiding the introduction after selecting a source.
- The drop-area download-tray SVG is frameless, with no colored tile, border or background behind the icon. Retain the drop-area boundary, button and touch targets.
- Help Basics is limited to three short steps: choose video/track; select an output method with optional time/volume changes; extract and save. Keep Japanese and English direct and parallel, without multi-sentence feature inventories or repeated modal instructions. The no-audio and save-without-preview caveats belong in Supported scope, not the Basics list. Privacy, stored preferences, offline support, codec details and version information remain unchanged.

## v1.2.0 — Waveform and range playback

- Use native radio buttons to choose the full track or a range. Selecting a range starts local waveform preparation. Show loading and cancellation while decoding, and offer retry after cancellation or failure.
- Present the waveform and time ruler above the exact time fields. Dim the audio outside the selection. Give the start and end handles distinct visual markers and accessible names. Display the selected duration and current playhead time.
- Keep each Start or End field next to its action for taking the current playhead time. Dragging handles, marking the playhead or typing a valid time updates the same selection and duration. Support keyboard adjustment of both handles using arrows, Shift+arrows and Home/End. Keep the fields usable if the waveform cannot load.
- Playing the selection starts at its start and stops at its end. When repeat is enabled, return to the start and play the same interval again. Reset restores the range to the full track length and leaves the range editor open.
- Use the cached preview WAV for editing and exporting. Bind it to the source generation and selected track. Stop obsolete playback, cancel pending decoding and revoke the preview URL on source/track replacement or leaving range mode. Keep preview preparation and extraction mutually exclusive.

## Time-range and volume editing (v1.2.0)

- The time and volume settings allow an optional Start/End time (`seconds`, `m:ss`, `h:mm:ss`, with whole hours/minutes and up to three fractional digits in seconds) and a gain preset (-12 / -6 / +3 / +6 dB) or **peak normalization to -1 dBFS**. Prefill End from the selected track's duration, falling back to the container duration. Refresh it from the decoded WAV length while the user has left End untouched. A blank End means the end of the track. Show validation errors near the affected fields.
- When either edit is enabled, disable stream copy. When starting from stream copy, default to WAV. Keep a selected conversion format and offer PCM16 WAV, MP3 or AAC/M4A as supported. Use the selected AAC/MP3 bitrate and MP3 channel setting.
- Decode the full selected track from its WORKERFS-mounted source to PCM16 WAV, or reuse the decoded waveform audio for that source and track. Slice the requested PCM frames. Apply the selected fixed gain with int16 saturation or a two-pass peak scan targeting -1 dBFS. Save the resulting WAV directly, or pass it through the embedded encoder for the selected compressed format. For compressed exports, the app wraps edited samples in verbatim FLAC subframes inside Ogg. This gives the pinned runner a supported, lossless input for its AAC and MP3 encoders.
- Before edits are selected, check WAV support, duration, channel count, sample rate and the estimated peak size of temporary audio buffers. Require a known duration and rate, mono or stereo, and a budget of 128 MiB at widths up to 560 px or 256 MiB at wider widths. Include the decoded WAV, its playback Blob, bounded scratch space and full-length export at the chosen format and bitrate. For MP3 and M4A, include the overlap between the Ogg input and the encoder output. Recheck the actual WAV before caching or editing. This estimate excludes browser and WASM internals and previously completed downloads. Explain restrictions even with settings closed and keep unedited whole-track extraction and conversion usable.
- Keep one cached WAV Blob. Read the selected samples in bounded chunks and send them directly to the WAV or Ogg writer. Normalize only over the chosen interval and preserve the original preview. Explain that converting 192 kHz audio resamples it to 96 kHz for M4A or 48 kHz for MP3.
- Peak normalization is **not** perceived-loudness/LUFS normalization or noise reduction. Fixed positive gain can clip; normalized output may amplify background noise. Empty/silent data must not divide by zero. A range must be nonempty, within the known source duration, and must not produce an output larger than the configured limit.
- Capture edit and encoding settings before processing and lock them until completion. Support cancellation during decoding, sample editing and final encoding. If a retry is cancelled or fails, retain the previous completed audio.
- Keep the editable output filename, localized Help/controls, PC/mobile format flow and accessible form labels; translate dynamic errors after switching languages.

## 3. Core user flow and states

Explicit states:

- `empty`: no video selected;
- `inspecting`: container/stream inspection in progress;
- `ready`: track and save method can be selected;
- `preparing`: WASM runtime/Worker preparation;
- `processing`: extraction/conversion in progress;
- `result`: completed output available;
- `error`: processing cannot continue.

Initial copy:

- 動画から音声を取り出す / Extract audio from a video
- MP4 / MOV / MKV / WebM など / MP4 / MOV / MKV / WebM and more
- primary action: 動画を選択 / Choose video
- Drag & Drop is supported.

Inspection starts immediately after selection.

Cancel during inspection returns to the empty picker. Cancel or replacement during first use must interrupt embedded runtime decompression and stop waiting for initialization. Dispose a late runner without replacing a newer one. Only reuse a successfully initialized runner.

After inspection the source summary shows the filename and detected audio track count, with duration and file size when available. Select a single track automatically and show the output settings directly. Show the audio selection and comparison section only when the video contains multiple tracks. Use title, language and default disposition to identify tracks. Show available codec, channel layout, sample rate and bitrate in the metadata.

## 4. Save methods

Present the supported formats in a compact radio group. Show one explanation for the currently selected format and update it when the selection changes. Keep the quality and editing controls separate from these choices.

### 4.1 元のまま / Original

Copy the selected compressed audio stream without decode/re-encode.

Show the selected format’s localized description, for example `元の音声を再圧縮せずに取り出します。`

Expose the following stream-copy mappings supported by the pinned Builder profile.

| Source audio | Default output |
|---|---|
| AAC | M4A |
| ALAC | M4A |
| MP3 | MP3 |
| Opus | OPUS |
| Vorbis | OGG |
| FLAC | FLAC |

Do not guess for an unverified codec. If safe stream copy is unavailable, show that the audio cannot be saved unchanged and offer MP3 / M4A / WAV conversion when the decoder path supports it.

MPEG-TS / raw ADTS AAC → M4A must use the necessary bitstream-filter path and be acceptance-tested.

### 4.2 MP3

Required for v1.0. Use `libmp3lame` from the dedicated Builder profile.

Quality choices:

- 128 kbps — 小さめ / Smaller
- 192 kbps — 標準 / Standard (default)
- 256 kbps — 高め / Higher
- 320 kbps — 最大 / Maximum

Do not expose VBR/ABR/psychoacoustic tuning in the normal UI.

MP3 output supports mono or stereo. For inputs with three or more channels, explain the conversion to the selected layout before processing.

LAME source/version/license/provenance must be pinned and managed in the Builder. Do not add GPL-only components merely to obtain MP3 output. Re-evaluate the final generated core license from the actual build configuration rather than describing it as MIT.

### 4.3 M4A / AAC

Use FFmpeg native AAC encoder.

Quality choices: 128 / 192 (default) / 256 kbps.

AAC input with **Original** uses stream copy. Choosing M4A conversion explicitly enables the AAC encoder.

### 4.4 WAV

PCM WAV, default PCM 16-bit. Preserve input sample rate where practical and preserve channel count within supported range. Do not claim WAV improves quality.

The selected WAV description identifies it as uncompressed audio for editing.

## 5. Advanced settings

Start with the quality settings and time/volume settings folded. Offer bitrate for M4A and MP3, and mono/stereo for MP3. Opening or closing settings preserves the choice, range and gain. An editing restriction remains visible when the controls are folded.

## 6. Output filename and result

When displaying track metadata in cells, keep the codec, bitrate, sample rate and channel values legible at both desktop and phone widths.

Filename is editable before save. Default:

`<source-basename>-audio.<extension>`

Example: `meeting.mp4` → `meeting-audio.m4a`.

Keep extension outside the editable basename field and manage it automatically. Sanitize invalid characters. Empty input falls back to a safe default.

The basename belongs to the next extraction. Choosing a source video automatically fills the field with its basename plus `-audio`. The field remains editable before extraction and is disabled during preparation/processing. Do not render a separate filename reset button or next-extraction helper row. Removing those controls must not alter track, format, quality, channel preferences, or any previously completed result.

Remove only the source filename's final extension when deriving the default. Keep internal dots in both source-derived and user-entered basenames (`lecture.part1.mov` → `lecture.part1-audio.m4a`). Repeated blur, extraction and save must not remove further segments. Sanitize path separators, Windows-invalid characters, control characters, trailing spaces/dots, and reserved device names even before a dot (`CON.v2` → `CON-file.v2`). Keep the existing 110 UTF-16 code-unit basename limit without splitting a surrogate pair; source defaults reserve six characters for `-audio`. Empty/all-dot input falls back to `audio`. The format-owned extension is separate from the editable basename, including when the user types a dot suffix.

A completed result displays its captured download filename, including the format extension, and the source interval used to create it. Show the whole track for a full or volume-only extraction. For a selected range, show its start and end on the source timeline and a duration with enough fractional precision to distinguish short clips. Keep this information with the result and its Blob URL when settings change or a retry fails or is cancelled.

The completed output appears in the same workspace with format, duration, size and preview when supported. The primary action becomes format-specific, for example `M4Aを保存 / Save M4A`. If the user changes settings for the next extraction, make Extract available again and keep the completed output accessible for saving with its captured filename.

If native playback is unsupported, explain that preview is unavailable but saving is still possible.

## 7. Input media behavior

Input video preview is not required for v1.0 and must never gate extraction. A HEVC/H.265 video that the browser cannot render may still be processed when the Builder can demux it and read the audio stream.

Supported input is determined from FFmpeg inspection, not filename extension alone. Principal verification targets:

- MP4 / M4V / MOV
- MKV / WebM
- AVI
- MPEG-TS / MPEG-PS
- FLV
- ASF / WMV
- 3GP
- other formats safely demuxed by the pinned Builder profile

Do not claim universal video-format support.

If there is no video stream but audio stream(s) exist, stop and show that the input is an audio file; optionally link to Audio Cutter & Joiner. If video stream(s) exist but there is no audio stream, show `この動画には音声がありません。` as a normal empty-result condition rather than a technical crash.

v1.0 processes one audio track per run. Batch/all-track extraction is future scope.

## 8. Progress, cancellation and replacement

Show a percentage only when the underlying operation provides a reliable progress value. Otherwise use indeterminate status text such as `音声を取り出しています…`.

Processing is cancellable. Cancel must terminate the Worker, discard partial output, preserve the selected video/track/output settings, and preserve any previous completed result when re-processing.

When a new source is selected:

- no unsaved completed result: replace without confirmation;
- unsaved completed result exists: confirm `新しい動画を開きますか？ まだ保存していない音声があります。` with cancel/open actions.

No custom Undo system is required for v1.0 because there is little reversible editing.

## 9. FFmpeg architecture

Do not add generic `@ffmpeg/ffmpeg`. Extend `ttomohisa/htmlapps-ffmpeg-wasm-builder` with `video-audio-extractor`.

Architecture:

`Video File → libavformat → audio stream inventory → stream copy OR audio transcode → audio file`.

Do not include unnecessary video encoder/decoder/filter/scaler functionality. Phase 1 specifically contains no audio decoder/encoder either; later phases add only the audio decode/encode path needed for MP3/M4A/WAV.

Required over the completed v1.0 profile:

- libavformat
- libavcodec audio functionality
- libavutil
- swresample for transcode phase
- required demuxers/audio decoders
- native AAC encoder
- PCM encoder
- libmp3lame
- required audio muxers/bitstream filters

Do not expose a UI that constructs arbitrary FFmpeg CLI strings. Use the existing public-libav runner contract.

## 10. Stream inspection contract

Do not load a second Media Inspector WASM. The extractor profile returns the minimum JSON needed before extraction:

- container
- duration
- file size
- video stream count
- audio stream entries with stream index, codec, codec tag, profile, bitrate, sample rate, channels, channel layout, language, title, default disposition, duration

Keep HDR/subtitle/full metadata inspection out of this app.

## 11. Runner API

Conceptual operations:

- Inspect: input → audio stream inventory JSON
- Stream Copy: input + selected audio stream + approved output format → audio file
- Transcode (later phase): input + selected audio stream + output codec + bitrate + mono option → audio file

The UI does not construct arbitrary FFmpeg command lines.

## 12. Large-file I/O and memory

Use WORKERFS for source video `File`/`Blob` input. Do not use `File.arrayBuffer()` to copy the complete source video into MEMFS.

Output may be generated in MEMFS for v1.0, so output size remains constrained by available browser/WASM memory. Do not impose an arbitrary small app-level input size cap and do not claim an unsupported maximum GB size.

Before stable release, stream-copy a multi-GB video in desktop Chrome/Edge and verify no full-input JS/WASM duplication, responsive UI, cancellation, output Blob/save and memory release.

For MP3 and M4A, estimate output size from the selected bitrate and output duration. For PCM16 WAV, use sample rate, channel count and two bytes per sample. A valid selected interval supplies the duration for an edited export. For stream copy, use the source audio bitrate and duration when available. Label estimates as approximate.

Group the selected encoding method (e.g. `PCM 16bit`) and approximate output size (e.g. `目安 1.3 MB`) near the output settings. The filename has its own editable field. Allow the facts to wrap at narrow widths.

## 13. Runtime network and dependency pinning

The completed standalone HTML performs no runtime external request.

Required CSP: `connect-src 'none'`.

No CDN, runtime GitHub download, Google Fonts, analytics, telemetry, external API, or update check.

FFmpeg assets are downloaded/pinned at app build/update time and embedded in the standalone artifact.

Production app builds must pin Builder release tag, exact asset name, release asset ID, byte count and SHA-256, following the existing video-app release-lock approach. Local Builder output may be used during development only. Stable release provenance must not point to a local Builder checkout.

## 14. LAME dependency requirements

At the implementation phase, re-check the current stable LAME upstream release and pin exact version/source commit/hash. Builder integration must include source pin, SHA-256, BUILDINFO, THIRD_PARTY_NOTICES, license documentation, corresponding source/provenance and browser smoke coverage. FFmpeg configure must explicitly enable libmp3lame.

## 15. Single workspace and primary action

Desktop and phone share a single workspace. Start with the file picker. After inspection, show the source summary and the available output controls together. Insert the audio track selector only when there is a choice. Present the completed audio inline so the user can see it and change settings for another extraction on the same screen.

Align the compact action area with the workspace and leave an inset between it and the viewport edges. Give the primary button a stable position through extraction, progress and saving. In the ready state it names the output format, for example **Extract MP3**. During preparation and processing it shows status or progress and **Cancel**. After success it offers **Save** with the actual output format. Changing the draft settings makes extraction the primary action again, with a separate **Save previous result** action. Cancellation or a failed retry preserves that file.

## 16. Smartphone layout

At phone widths the same source, format choices, optional settings and completed output reflow into one column. Keep long filenames readable and playback controls near the waveform. The primary action stays fixed above the bottom safe area as the user scrolls. Reserve enough space to bring the last field and its controls fully into view.

## 17. Responsive and accessibility requirements

Verify from 320px upward:

- no horizontal scroll;
- long filenames/track titles/English strings wrap safely;
- fixed bottom UI does not cover content and respects safe areas;
- dialogs remain within the viewport and are fully scrollable;
- major touch targets about 44px or larger;
- output filename does not break layout.

Accessibility:

- keyboard operation;
- visible focus;
- correct labels and `aria-label` where needed;
- `aria-live` statuses;
- Enter/Space activation;
- Escape closes dialogs;
- state not communicated only by color;
- respect `prefers-reduced-motion`;
- format and track radios work by keyboard.

Use SVG icons, not emoji. `assets/favicon.svg` and the upper-left brand icon use the same design. Primary color is `#16624F`; no gradients.

## 18. Japanese / English

One HTML supports Japanese and English without reload. The header shows EN in Japanese and JA in English, with localized target-language accessible labels and tooltips. Help has a localized accessible name and tooltip and closes with its Close button, Escape, or an outside-backdrop click, restoring focus to the opener; clicks inside stay open. Use natural UI wording rather than literal translation. Verify long English strings at 360px.

## 19. Error model

Distinct user-facing states:

- no audio: `この動画には音声がありません。`
- audio-only input: `これは音声ファイルです。`
- unreadable/corrupt/unsupported container;
- stream copy unavailable;
- unsupported decoder for conversion;
- encoder failure;
- insufficient memory;
- cancel.

Put FFmpeg stack/log detail under a technical-details disclosure. Do not dump it directly into primary UI.

## 20. Security and async source guard

Treat media as untrusted input. Parsing/conversion runs in a Worker. Render metadata as text, never HTML. Sanitize filenames. Never fetch metadata URLs, artwork, or external images. Revoke Blob URLs. Ignore callbacks/results from terminated or stale Workers.

Use a source-generation ID/token. When input A is processing and input B becomes current, any later A inspection/processing result must be discarded.

## 21. Persistence

Never persist video/audio bytes, track contents, generated bytes or filename history.

LocalStorage may store only lightweight preferences such as UI language, last output format, MP3 bitrate, AAC bitrate, and mono option.

## 22. Current scope limits

Editing supports one time range, fixed gain and peak normalization. Multiple cuts, joining, fades, perceived-loudness normalization, silence removal, denoise, EQ, pitch/speed, subtitle extraction, video conversion/compression, batch input, all-track batch extraction, track mixing, URL/YouTube download, cloud save, DRM bypass and metadata editing are outside the current scope.

Direct users to appropriate Browser Kitty audio/video tools where useful.

## 23. Future candidates

After v1.0 only if demand justifies them: multi-video batch, extract all tracks, ZIP, FLAC conversion, metadata-preservation options, cover-art extraction, File System Access streaming output, and avoiding MEMFS for large outputs.

## 24. Phase 1 acceptance tests — stream copy

Browser smoke coverage must include:

- MP4 H.264 + AAC stereo → AAC detected → M4A → no re-encode → playable audio and matching duration;
- MOV HEVC + AAC → extract audio even where browser cannot preview video;
- WebM VP9 + Opus → Opus stream copy;
- MKV with Japanese AAC / English Opus / Commentary AAC → all three listed and individually selectable;
- MPEG-TS AAC ADTS → M4A correctly;
- video-only → no-audio state;
- audio-only → audio-file state at app layer;
- corrupt file → friendly error plus technical detail.

## 25. v1.0 transcode acceptance tests

- AAC → MP3 128/192/256/320;
- Opus → M4A/AAC;
- AAC → WAV;
- 5.1 → MP3 stereo with preflight disclosure;
- stereo → mono MP3 using its channel control;
- cancel/retry/reprocess;
- editable output filename;
- Japanese filename and non-ASCII metadata.

## 26. Browser targets

Primary: current stable Chrome and Edge. Verify Android Chrome. Where feasible verify Safari, Firefox, iOS Safari and show accurate limitation messaging for unsupported browser/codec behavior. Direct `file://` standalone use is required.

## 27. Repository and release assets

Final release follows the template structure and produces:

- `dist/index.html`
- `dist/index.self-extract.html`
- `dist/dependency-manifest.json`
- `dist/build-size-report.json`
- `dist/.nojekyll`

Final repository assets:

- `assets/favicon.svg`
- `assets/screenshot.png`
- `assets/screenshot-en.png`
- `assets/screenshot-mobile.png`

README follows Browser Kitty app conventions and includes Overview/Screenshot, Features, Usage, Supported formats, Privacy, Browser support, Development, Build, FFmpeg WASM dependency and License. Avoid marketing-heavy claims.

## 28. Original v1.0 development plan

### Phase 0 — initialization / v0.1.0 foundation

- unpack latest template;
- read `AGENTS.md`;
- replace APP_SPEC with this contract;
- update `app.config.json` and repository identity;
- provisional favicon;
- verify starter build, unresolved placeholders, bilingual switching and readable/self-extract generation.

### Phase 1 — Builder Foundation

In `htmlapps-ffmpeg-wasm-builder`, add the `video-audio-extractor` profile with inspect JSON, selected audio stream, stream copy, WORKERFS and output file. Do not add MP3 encode yet. Browser smoke: MP4/AAC→M4A, WebM/Opus, MKV multi-audio, MPEG-TS/AAC, no-audio.

### Phase 2 — app v0.1.0 Stream Copy

File picker/Drop, inspecting state, file card, track display, one-track selection, original-quality mode, filename, process/cancel/result/preview/save and basic errors. End-to-end MP4/AAC→M4A.

### Phase 3 — app v0.2.0 Multi Audio / Compatibility

Language/title/default/bitrate/layout UI, compatibility matrix/fallback, HEVC MOV audio extraction, MPEG-TS handling.

### Phase 4 — app v0.3.0 M4A / WAV Conversion

Builder native AAC + PCM WAV + swresample + channel/sample-rate handling; app bitrate/mono/size estimate.

### Phase 5 — app v0.4.0 MP3 / LAME

Builder LAME pin/build/license/provenance/smoke; app MP3 128/192/256/320, 192 default, multichannel→stereo disclosure and mono option.

### Phase 6 — app v0.5.0 Result / Error UX

Result preview/size/duration/editable filename, unsupported preview, replacement confirm, cancel recovery, memory/corrupt/decoder/encoder error separation and technical-detail foldout.

### Phase 7 — app v0.6.0 Smartphone / Accessibility

Mobile tabs Video/Audio/Format/Result; safe area, 320/360/390, long names/English, dialogs, keyboard, screen-reader labels/focus/live region.

### Phase 8 — app v0.7.0 Robustness

Multi-GB, long duration, no/multi audio, unsupported/broken input, rapid replacement, replacement during processing, repeated conversion, cancel→retry, Blob URL/Worker cleanup, stale results and memory behavior.

### Phase 9 — app v0.8.0 Privacy / Offline / Bilingual

`connect-src 'none'`, runtime network 0, offline/file://, Japanese/English, help/privacy/supported formats/limitations/engine information.

### Phase 10 — app v0.9.0 Release Candidate

README/favicon/screenshots, notices, version consistency, Pages/Actions/repository/standalone/self-extract checks and build-size review.

### Phase 11 — v1.0.0 Final Release

Final PC/mobile/language/input/output/privacy/build regression per the formal specification. Do not delay stable release solely because future-feature ideas remain.

## 29. Builder release strategy

Development may consume a local Builder output. Production must consume a tagged Builder Release. The v1.0.0 production pin is FFmpeg WASM Builder v1.10.0, asset `ffmpeg-wasm-video-audio-extractor-v1.10.0.zip`, SHA-256 `e7b1f45792b1589b6b7d82f61d0ec3cb06c11e9404e6333d26c5a12bcf216a4f`. Local Builder imports remain development-only and must not satisfy the production repository check.

## 30. Definition of Done

v1.0.0 requires correct audio-stream recognition, multi-track selection, tested stream copy, MP3/M4A/WAV output, editable filename, result preview where supported, cancel, extraction when browser video playback is unavailable but FFmpeg can read audio, no-audio handling, WORKERFS source input, desktop/smartphone/JA/EN, readable and self-extract standalone, direct file:// operation, no runtime external network, correct CSP, README/favicon/screenshots, green Actions and major regression tests.

## 31. Implementation priority

1. recognize audio correctly;
2. extract correctly;
3. convert correctly;
4. make state understandable;
5. make smartphone flow good;
6. polish UI;
7. future features.

Prefer reliable completion of one task over adding features.

## v1.0.2 icon consistency

- The canonical icon background and matching green details use `#16624f`.
- Background corner radii are exactly 25% of their corresponding width and height; existing bounds, padding, and foreground artwork are preserved.
- Header, favicon, and self-extract loader inherit the canonical `assets/favicon.svg`.

## Dialog and narrow-header bounds (1.0.3)

- Native Help and confirmation dialogs keep a fixed header and an internally scrollable body; final content and affirmative/cancel controls remain reachable at short and narrow viewports.
- Lock both background page scrolling roots only while a native modal is open. Dismiss confirmation by Close, Cancel, Escape or an outside-backdrop click, preserving existing audio and restoring opener focus. Inside and keyboard-generated child clicks do not dismiss it.
- If resizing hides or removes the confirmation opener, return focus to a visible workspace control or the Help button.
- The narrow header wraps its complete localized name while retaining the language and Help controls. Preserve the existing decorative shared shield and canonical app artwork.

## v1.0.5 8px spacing and restrained card hierarchy

- Use an 8px visual spacing scale for CSS margins, padding and gaps (0, 8, 16, 24, 32px, etc.) in desktop/mobile and dialogs; preserve minimum tap target sizes, border widths, and native safe-area insets separately.
- Remove the visible hero heading while preserving an accessible h1 in the document outline. The remaining description and desktop local-processing badge share a compact row. On mobile, collapse the entire intro after a video is chosen.
- Keep panels as quiet boundary markers: no box shadows, light separators, an 8px corner radius, and subtle selected-track/format accents rather than filled cards.
- Verify structural/spacing constraints in source, readable, root, and self-extract builds, and browser geometry at narrow viewport sizes.

## v1.0.5 compact UI and post-merge release

- Within the workspace, use spacing, separators and selected-state emphasis to distinguish source selection, track metadata, formats, settings and completed audio.
- Use the same down-arrow-to-tray SVG motif as PDF Fill & Sign for the video drop zone. Do not change the canonical favicon/brand icon.
- Apply the shared 820px breakpoint to the informational local-processing badge and footer. Retain a screen-reader-accessible h1. Show the introductory paragraph initially and collapse it after source selection at widths of 560px or below.
- Help Basics must explain how to choose a video/track, the distinction between unchanged extraction and conversion, and how to save when preview is unavailable. Remove nonessential instructions about how to dismiss dialogs. Keep functional Esc/backdrop/Close support.
- On a merged PR into main, validate/build the production one-file artifacts, then create an immutable v<version> tag and GitHub Release with readable and self-extract HTML assets. Do not create duplicate releases for a previously published version.

## v1.0.5 playback, localization and processing consistency

- Rendering a completed result again (including on language changes or save) must not reset the audio element's current source or playback position. Unsupported-preview guidance remains visible and localized after a language change.
- Source inspection errors and retry/cancel messages must be derived from translation keys so a language change updates visible dynamic errors without reloading media.
- For full-track output, duration and size estimates favor the selected audio track's positive duration over the whole video duration. Use playback metadata to refine the full-track result duration when available. For a selected range, retain the source interval and edited clip duration captured at export.
- Capture the output basename, encoding bitrate and channel choice at extraction start, before asynchronous runtime preparation. Track selection, format, bitrate, channel options and output basename remain unavailable for editing during preparation and processing, including on language rerenders. Source replacement and cancellation remain supported.
- Preserve completed results and their captured filenames on failed/cancelled retries.

## Shared mobile footer and Help metadata

- The page header shows the app name and actions. The footer shows the app version, MIT License and a GitHub repository link at widths above 820px. Keep the action area accessible at narrower widths.
- Keep About this app as the final Help disclosure on desktop and mobile. Show the app version, license and UTC build time. Include separate disclosures for the full app license and for the embedded libraries, with a link to their license and source notices.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.

## v1.2.2 — Interaction requirements

Video selection for audio extraction now uses the visible picker for keyboard input. Tab skips invisible controls. Enter or Space opens the picker once.

## v1.2.3 — Inspection and editing checks

- At 1280 × 900 with the single-track fixture and default settings, both range fields and playhead actions fit above the fixed action bar when the waveform opens. Keep them reachable by scrolling on smaller screens.
- Help and confirmation Close buttons have at least a 44 × 44 CSS pixel target, including on narrow screens.
- When a local worker cannot read a selected file, show a localized read error with browser guidance. Preserve WORKERFS and the offline network policy.
- After editing a filename, the first click on Extract or Save previous result must work even when leaving the field triggers a change event.
