# Changelog

## [1.2.3] - 2026-12-31

- Cancel the initial video check, including runtime decompression. A replacement video can start immediately. Show specific guidance if a local browser worker cannot read the file.
- Keep one waveform WAV Blob and edit the selected audio in chunks. Check temporary buffer sizes before decoding and again before creating the preview or exporting. Some long tracks now qualify only for unedited extraction or conversion.
- Give both dialog Close buttons a 44 × 44 px target. Keep the time fields and playhead actions above the action bar at 1280 × 900 with a single track.
- Fix a missed first click on Extract in WebKit after changing the filename.
- Explain high sample rate conversion in both languages. Run the Help, icon and mobile app information tests in the repository check.

## [1.2.2] - 2026-12-26

- Video selection for audio extraction now uses the visible picker for keyboard input. Tab skips invisible controls. Enter or Space opens the picker once.

## [1.2.1] - 2026-12-25

- Place the version and app license in the desktop footer. Make version details, source and the license available offline in Help on phones and desktops.
- Add a version-only copy action with a manual fallback when clipboard access is denied.
- Embed the license texts and notices from the pinned FFmpeg distribution alongside the existing source information.

## [1.2.0]

- Show the app version in Help and the desktop footer. Add the UTC build time, app license text, library notices and GitHub link.
- Validate fractional seconds in range fields. Minutes and hours must be whole numbers. Reject end times outside the track and use the full decoded duration for an untouched End when previewing.
- Fix M4A and MP3 encoding for very short selections from high-sample-rate tracks so the exported clips can be played.
- Resume incomplete release drafts for the same merge commit. Verify both HTML attachments before publishing and preserve existing public releases.
- Use one extraction workspace on desktop and phone. The source summary shows the filename and track count. The track picker appears for videos with multiple audio tracks.
- Choose the output format from compact radio buttons. Show the selected format’s description and keep quality, time range and volume settings folded until needed. Editing limits are visible while the settings are closed.
- Keep extraction, progress, cancellation and saving in a compact action bar aligned with the workspace. The primary button stays within reach above the phone’s bottom safe area. Changing settings makes the next extraction available and provides a separate action to save the previous file.
- Choose the full track or a range with radio buttons. The waveform’s time ruler, marked handles, shaded margins and duration show which audio will be extracted. Enter exact bounds, mark them at the playhead, or reset the range to the full track. Play the selection from its start and optionally repeat it.
- Compare audio tracks locally at the same playback position before extracting one.
- Save a trimmed, volume-adjusted or peak-normalized track as PCM16 WAV, MP3 or AAC/M4A. MP3 and M4A use the selected bitrate, and MP3 also uses the selected channel setting.
- Show why time and volume editing are unavailable before the user chooses an edit. Whole-track extraction remains available when the decoded audio would exceed the editing limit.
- Show the exact download filename, source range and fractional clip duration in Result. These details stay with the completed file when settings change for the next extraction.

## [1.1.0] - 2026-11-21

### Release-candidate regression review
- Fix a waveform-cache extraction progress indicator that remained indeterminate during PCM editing; show determinate progress through completion.
- Add real Chromium smoke coverage for Opus-to-MP3 and Opus-to-M4A conversion after waveform editing, including browser-decoded output and extension checks.
- Expand PCM edge-case tests for silent normalization, positive-gain clipping, invalid and oversized WAV inputs, interrupted processing, waveform-load cancellation/retry and stale-source prevention.

### UI polish
- Restore a modest 8px top gap above the introductory description for a more balanced desktop/mobile layout.
- Remove the background and border around the drop-area tray icon while retaining the outlined drop area.
- Simplify Help Basics to three short steps in both languages, with unsupported-input and non-previewable-save notes in Supported scope.

### Waveform selection
- Automatically prepare and show the waveform when Set a time range is selected, without a separate Show waveform action; allow retry only if loading fails or is cancelled.
- Prefill End from the selected track's duration, update from decoded WAV duration while untouched, and retain manual/end-handle changes.
- Remove redundant hint text below the waveform and time controls; keep the intro spacing compact without eliminating it.
- Generate a local PCM-derived waveform on demand. Play/pause, click/tap seek, set start/end at playhead, drag range handles and adjust sliders with the keyboard on mobile and desktop.
- Reuse WAV preview data during export, cancel stale load operations, and release preview Blob URLs when changing sources/tracks or leaving range mode.
- Shorten the WAV-only editing note without the extra warning sentence.

### Added
- Extract a selected time range using seconds, m:ss or h:mm:ss inputs, with an optional open-ended End time.
- Adjust audio gain by -12, -6, +3 or +6 dB, or normalize the resulting WAV samples to approximately -1 dBFS peak.
- Decode the selected track to a temporary PCM16 WAV through the already-embedded local WASM runner and process PCM samples locally. Edited audio saves as WAV only; ordinary no-edit stream copy and M4A/MP3/WAV conversion remain unchanged.
- Use field-local errors and a memory-safety cap (128 MiB estimated temporary PCM on mobile, 256 MiB desktop), with documented known-duration and mono/stereo restrictions.
- Add synthetic PCM regressions, browser WAV output/decoding tests, and bilingual instructions.

## [1.0.5] - 2026-11-20

### Improved UI and release workflow
- Group the selected encoding method (`PCM 16bit`, MP3 bitrate, etc.) with the approximate output size immediately ahead of Extract audio on desktop and smartphone, rather than splitting these facts between the filename row and action row.
- Add bilingual accessible labeling and layout checks for the grouped facts, preserving size recalculation and small-screen behavior.
- Remove the redundant filename reset button and its helper text, while retaining editable prefilled filenames and stable completed results.
- Add 16px horizontal padding to each audio metadata field on desktop and smartphone, keeping separators and the 8px spacing system.
- Update filename regressions and add Chromium checks for the simplified filename UI and metadata insets.
- Tighten the intro spacing to 8px above/below the text on mobile, reducing empty space between the sticky header and first workflow panel.
- Standardize all authored CSS margin/padding/gap spacing to an 8px grid, including desktop, mobile, and dialogs; preserve tap targets and device safe areas.
- Remove the visible hero heading, retain a screen-reader-only page heading, and collapse the introductory area completely after video selection on mobile.
- Tone down panel boundaries, surfaces and selected-state highlights; retain clear step separation without nested card shadows.
- Add spacing/hierarchy checks for source and standalone builds and Chromium checks for the simplified layout.
- Simplify nested borders and boxed settings on desktop and mobile, while retaining clear workflow panel boundaries and selected states.
- Match the PDF Fill & Sign download-tray icon in the video drop area.
- Hide the local-processing badge on mobile, and hide the intro description after a video is selected on mobile.
- Replace redundant modal-closing instructions with practical bilingual Help on supported extraction, choosing a track, saving and preview limitations.
- Create the version tag and publish a GitHub Release containing both standalone HTML variants when a version-changing PR is merged into main; skip already released tags.
- Add Chromium regressions for the icon, contextual intro, mobile badge and revised Help.

### Fixed
- Preserve current audio preview position and unsupported-preview state during language changes, saving, and result updates.
- Re-translate source errors, processing failures, cancellations, and preview warnings when switching between Japanese and English.
- Prefer the selected audio track's duration for estimates/results and update the result with actual playback metadata when available.
- Capture output filename, bitrate, and channel settings at extraction start; lock editing while preparing or processing.
- Add regression coverage for both standalone variants and synchronize the Japanese/English READMEs with v1.0.5.


## 1.0.4 - 2026-10-27

- Hide the informational mobile footer and move build information to the end of Help.
- Remove redundant language-switching instructions from Japanese and English Help. Preserve the adjacent state-retention, accessibility, and dialog guidance where present.


## [1.0.3] - 2026-10-10

### Fixed
- Keep Help and confirmation headers visible while their bodies scroll on short or zoomed viewports.
- Prevent background page scrolling while a native modal is open, and dismiss confirmation backdrops without losing existing audio.
- Restore confirmation focus to a visible control after a responsive breakpoint hides the original opener, without changing the active page or audio result.
- Wrap the narrow header title and version instead of clipping them; preserve the shared decorative local-processing shield.
- Add source-handler and generated layout regressions.

## [1.0.2] - 2026-10-09

### Fixed
- Normalize the canonical app icon to `#16624f` with exact 25% background corner radii, preserving existing artwork and padding.
- Keep the app header, favicon, and generated standalone variants synchronized.

## [1.0.1] - 2026-10-07

- Standardize the language switcher to EN / JA with localized target-language labels/tooltips and add the localized Help tooltip. Preserve fully local processing copy.
- Fix Help backdrop dismissal through the existing close/focus-restoration path; keep content clicks, Close, and Escape behavior intact.
- Add executable header, preference-reload and Help-boundary regressions for source, readable/root and restored self-extract runtimes.

- Added **Use video name / 動画名を使う** to restore the next extraction's source-derived filename and focus the field.
- Fixed repeated filename normalization removing internal dot segments from source-derived and custom basenames.
- Hardened bounded filename sanitation for dotted Windows device names, trailing dots, control characters, and Unicode. Completed-result filenames and Blob URLs remain unchanged by edits/reset.
- Added dependency-free synthetic filename/reset regressions across source, readable/root output, and restored self-extract output in the repository check.

## 1.0.0 - Stable release - 2026-10-02

- Promoted the release candidate to the first stable release without changing the verified extraction/conversion feature set.
- Updated the visible app version and Help scope to v1.0.0 and removed release-candidate wording from user-facing UI.
- Kept the production runtime pinned to the exact FFmpeg WASM Builder v1.10.0 `video-audio-extractor` Release asset and provenance.
- Reworked the English and Japanese READMEs to follow the PDF Organizer release structure, including demo, screenshots, quick start, usage, Pages publishing, build layout, privacy, limitations, dependency details, and licensing.
- Added fresh Japanese desktop, English desktop, and smartphone screenshots for the v1.0.0 UI.
- Retained the desktop result-to-Format navigation fix, mobile workflow behavior, local-only preference boundary, standalone/root HTML byte equality, and self-extract byte-restoration checks.

## 0.9.0 - Release candidate - 2026-09-30

- Pinned the release candidate to the tagged FFmpeg WASM Builder v1.10.0 `video-audio-extractor` asset, including exact Release ID, asset ID, byte count, SHA-256, BUILDINFO checksum, corresponding-source checksum, and release commit in vendor provenance.
- Replaced development-only Builder provenance with stable GitHub Release provenance and tightened repository/build checks so a development core cannot accidentally satisfy the RC contract.
- Rewrote the English and Japanese READMEs around the established PDF Organizer structure, with quick start, supported outputs, GitHub Pages, build layout, privacy, limitations, dependency provenance, and license sections.
- Fixed desktop “Change settings and extract again” and “Back to settings” actions so they scroll to and focus the Format section instead of using the mobile-only page switch.
- Kept the mobile result-to-format behavior unchanged.
- Updated the app version/help scope to v0.9.0 RC and froze the current user-facing feature set for release-candidate verification.
- Aligned with the current `htmlapps-template` build contract by generating `video-audio-extractor.html` at repository root as an exact copy of `dist/index.html`.
- Consolidated README/release checks and documented the tagged Builder Release asset used for final v1.0.0 validation.

## 0.8.0

- Added preference persistence limited to UI language, last output format, AAC bitrate, MP3 bitrate, and MP3 mono/stereo.
- Kept video/audio bytes, filenames, processing history, and generated output out of LocalStorage.
- Added explicit Help text for local preference storage and direct offline / `file://` use.
- Expanded privacy wording to state that both selected video and generated audio remain local and that runtime external network access is absent.
- Moved dynamic error and audio-summary labels into the shared JA/EN translation dictionary.
- Preserved the user-selected MP3 mono/stereo preference instead of resetting it when a source or track changes.

## 0.7.0

- Added per-operation IDs so stale inspect/extract completions cannot overwrite a newer source or retry.
- Guarded against duplicate processing starts and made cancellation explicit during runtime preparation and processing.
- Cleared audio preview references and revoked Blob URLs when completed results are replaced or the page is really unloaded.
- Dropped completed output Uint8Array references immediately after creating the result Blob to reduce peak retained memory.
- Preserved BFCache pages by skipping unload cleanup when `pagehide.persisted` is true.
- Reset disposed runtime references on real unload so a disposed runner cannot be reused.
- Changed save status wording to reflect that the browser download was started, rather than claiming the file definitely reached storage.
- Added the missing Japanese result/error/save-state translations introduced in v0.5.0.

## 0.6.0

- Raised interactive controls to at least 44 px touch targets and improved 320 px / safe-area layout.
- Added mobile workflow position correction so fixed header/bottom tabs do not cover the active panel.
- Added arrow-key navigation and current-step semantics for the mobile workflow tabs.
- Added live status announcements, progressbar semantics, alert handling, and accessible labels for dynamic processing/result states.
- Made unavailable workflow panels inert so keyboard focus cannot enter disabled steps.
- Restored focus after dialogs and moved focus to the active step after automatic mobile transitions.

## 0.5.0

- Added persistent Result-step states for processing failure and cancellation.
- Preserve the previous completed audio when a retry fails or is cancelled.
- Added retry/back actions and collapsible technical diagnostics.
- Added visible unsaved/saved state and “Save again” behavior.
- Freeze the result filename at completion time.

## 0.4.0 - MP3 conversion - 2026-09-30

- Adds MP3 conversion using the dedicated Builder profile with LAME 4.0 / libmp3lame.
- Adds 128 / 192 / 256 / 320 kbps MP3 bitrates, with 192 kbps as the default.
- Adds mono / stereo output selection and warns when a source with more than two channels will be reduced for MP3.
- Keeps stream copy, M4A conversion, and WAV conversion as separate existing paths.
- Requires the embedded Builder manifest/runtime to advertise MP3, all four bitrates, mono/stereo, and `libmp3lame` before packaging.
- Builder artifact provenance is filled from the successful PR #7 browser-smoke workflow before the development ZIP is produced.

## 0.3.0 - M4A / WAV conversion - 2026-09-30

- Adds an explicit save-method selector: original quality, M4A, or WAV.
- Adds native AAC/M4A conversion at 128 / 192 / 256 kbps, with 192 kbps as the default.
- Adds PCM signed 16-bit WAV conversion while preserving source sample rate and channel layout where the Builder supports them.
- Keeps stream copy and transcode as separate Builder operations so unchanged extraction never decodes/re-encodes audio.
- Estimates M4A output from the selected AAC bitrate and WAV output from sample rate, channel count, and PCM16 size.
- Requires the embedded Builder manifest/runtime to advertise the complete v0.3 transcode contract before standalone packaging.

## 0.2.0 - Compatibility expansion - 2026-09-30

- Expands the lossless stream-copy UI for Builder-verified ALAC, MP3, Vorbis, and FLAC compatibility in addition to AAC and Opus.
- Adds output MIME handling for MP3, OGG, and FLAC while keeping the generated extension controlled by the inspected stream mapping.
- Uses the finalized Video Audio Extractor icon for both the app header and favicon.

## 0.1.0 - Stream-copy foundation - 2026-09-30

- Initialized Video Audio Extractor from the current Browser Kitty HTML app template.
- Added the dedicated `video-audio-extractor` FFmpeg WASM Builder integration.
- Added WORKERFS-based source video inspection without copying the full input through `File.arrayBuffer()`.
- Added AAC → M4A and Opus → OPUS stream-copy extraction, limited to combinations covered by Builder browser smoke tests.
- Added multiple-audio-track selection using language, title, and default-track metadata without exposing internal stream numbers in the normal UI.
- Added empty, inspecting, ready, preparing, processing, result, and error states; cancellation; stale-source guards; and confirmation before replacing an unsaved completed result.
- Added editable output filenames, output-size estimates, result preview when supported, explicit format-specific save buttons, Japanese/English UI, and smartphone Video / Audio / Format / Result tabs.
- Added complete-local-processing runtime policy with `connect-src 'none'`, embedded FFmpeg assets, and development Builder provenance.
- Stable FFmpeg release pinning remains pending a Builder release that contains the `video-audio-extractor` asset.

- Normalize selected `File` objects to Blob-backed WORKERFS inputs with `file.slice()` so browser behavior matches the Builder smoke path without reading the full source into JavaScript memory.
- Add collapsible inspection diagnostics so runtime/FFmpeg failures are no longer hidden behind a generic unsupported-file message.
- Allow WebAssembly compilation under CSP using the narrowly scoped `wasm-unsafe-eval` source.
- Keep hidden workflow status elements hidden before a video is selected.
