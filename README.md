# Video Audio Extractor

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-video-audio-extractor/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-video-audio-extractor/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-16624F)](video-audio-extractor.html)
[![FFmpeg WASM Builder](https://img.shields.io/badge/FFmpeg%20WASM%20Builder-v1.10.0-16624F)](https://github.com/ttomohisa/htmlapps-ffmpeg-wasm-builder/releases/tag/v1.10.0)

[日本語版 README](README.ja.md)

A privacy-focused, single-HTML Browser Kitty app for extracting one audio track from a video without uploading the selected media to a server. Supported audio can be saved unchanged, or converted locally to M4A, MP3, or WAV.

This guide covers **v1.2.3**. For the current published version and its files, see [GitHub Releases](https://github.com/ttomohisa/htmlapps-video-audio-extractor/releases/latest).

## 🚀 Live demo

Open the published app in your browser.

### [Open Video Audio Extractor on GitHub Pages](https://ttomohisa.github.io/htmlapps-video-audio-extractor/)

GitHub Pages delivers the initial HTML. After it loads, video inspection, audio extraction, conversion, preview, and output creation are processed locally in the browser. The video you select is not uploaded by the app.

[![Video Audio Extractor workspace in English](assets/screenshot-en.png)](https://ttomohisa.github.io/htmlapps-video-audio-extractor/)

## Features

- **Extract without re-encoding when supported** — AAC → M4A, ALAC → M4A, MP3 → MP3, Opus → OPUS, Vorbis → OGG, and FLAC → FLAC use verified stream-copy paths.
- **Convert to common audio formats** — Convert to M4A/AAC, MP3 with LAME 4.0, or uncompressed PCM16 WAV.
- **Compare audio tracks** — Listen at the same point in different tracks before choosing one. Language, title and default-track labels are shown when available.
- **Extract a time range** — Mark a passage on the waveform, listen to the selection once or on repeat, then save it as M4A, MP3 or WAV.
- **Adjust volume** — Choose -12, -6, +3 or +6 dB, or normalize the highest peak to -1 dBFS.
- **Avoid an initial full-file JavaScript copy** — The original `File` / `Blob` is mounted through WORKERFS instead of being read in full with `File.arrayBuffer()`.
- **Use one HTML file** — FFmpeg JavaScript, WebAssembly, the browser runtime, and the app UI are embedded in the standalone build.
- **Work offline after obtaining the HTML** — The standalone file can be opened directly with `file://` in supported browsers.
- **No runtime external connection** — The generated app uses `connect-src 'none'` and contains no CDN, analytics, telemetry, remote font, or runtime update request.
- **One workspace on desktop and phone** — Choose a video, set the format and save the result on the same screen. Switch between Japanese and English at any time.

## Quick start

### Use the web demo

No account or installation is required. [Web demo](https://ttomohisa.github.io/htmlapps-video-audio-extractor/)

### Use the standalone file

1. Download the readable HTML from the latest release. The attachment labeled `video-audio-extractor.html` downloads as `index.html`. [Download readable HTML](https://github.com/ttomohisa/htmlapps-video-audio-extractor/releases/latest/download/index.html)
2. Open it in a current Chrome or Edge browser.
3. Choose or drop a local video.
4. Select an audio track when the file contains more than one.
5. Choose **Original**, **MP3**, **M4A** or **WAV**.
6. Extract the selected format, review the result, and save the file from the action bar.

No local server or media upload is required.

### Use the smaller self-extracting file

Download and open `index.self-extract.html` from the latest release. GitHub displays it as `video-audio-extractor.self-extract.html`. It restores the readable HTML locally with `DecompressionStream`. [Download self-extracting HTML](https://github.com/ttomohisa/htmlapps-video-audio-extractor/releases/latest/download/index.self-extract.html)

## Usage

1. Choose or drop a video. With a keyboard, Tab to **Choose video** and press Enter or Space. You can cancel the initial check to return to the video picker. The source summary shows the filename and audio track count. A single track is selected automatically.
2. With two or more tracks, choose **Listen** beside a track. Seek in the player, then listen to another track to compare the same passage. Select the track you want to extract separately.
3. Choose **Original**, **MP3**, **M4A** or **WAV**. The explanation below the options describes the selected format. To change the M4A or MP3 bitrate, open the quality settings. MP3 also offers mono and stereo.
4. To trim or change volume, expand **Edit range & volume**. Leave **Full track** selected to use all the audio, or choose **Select range** to mark a clip on the waveform. For volume, choose a dB adjustment or **Normalize peak to -1 dBFS**. Starting an edit from **Original** selects WAV. You can also choose MP3 or M4A.
5. Edit the suggested output filename if needed, then extract the selected format. For example, **Extract MP3** changes to progress and **Cancel** during processing, then to **Save MP3** when the file is ready. On a phone, the action bar stays near the bottom as you scroll.
6. Check the completed file’s name, source range and duration. Preview it if your browser supports the format. To make another version, change the settings on this screen. **Save previous result** still downloads the completed file under its original name while you set up the next extraction.

The filename field applies to the next extraction. For example, `lecture.part1.mov` becomes `lecture.part1-audio.m4a` when saved as M4A. The completed file keeps its name and source range when you change the settings for another extraction. A volume-only edit covers the full track. For a clip, the result shows its source start and end times and preserves fractional seconds in its duration.

If you open a new video while a completed result has not been saved, the app asks before replacing it.

## Advanced time and volume editing

Drag the start and end handles along the waveform’s time ruler. The shaded portions fall outside the clip, and **Selection length** shows how much audio you have selected. To mark a boundary by ear, move the playhead to that point and choose **Use playhead** beside **Start** or **End**. To set it precisely, enter seconds, `m:ss` or `h:mm:ss`, with up to three decimal places in the seconds field. A blank End includes the rest of the track. The fields also work if the waveform cannot load.

Choose **Play selected range** to listen from Start to End. Enable **Repeat selection** to hear the same passage several times. **Reset range** restores the full track length and keeps the editor open.

Even for a short clip, the app decodes the entire track to PCM16. Editing requires a supported mono or stereo track with a known duration and sample rate. The estimate covers the decoded audio and temporary buffers for preview and export. The limit is **128 MiB at screen widths up to 560 px** or **256 MiB at wider widths**. Browser and FFmpeg memory use and completed files are separate.

If a track exceeds the limit, the reason appears even with the settings closed. For MP3 or M4A, a lower bitrate or switching to WAV can reduce the estimate. You can still extract or convert the whole track. If needed, choose **Full track** and set volume to **Unchanged**.

Positive gain can clip loud peaks. Peak normalization scales all samples by the same factor and can also raise background noise. WAV saves the edited PCM samples directly. For MP3 or M4A, the app encodes those samples locally at the bitrate you choose. The size estimate uses the selected range and output format.

## Supported outputs

### Unchanged extraction

| Source audio | Output | Method |
| --- | --- | --- |
| AAC | M4A | Stream copy |
| ALAC | M4A | Stream copy |
| MP3 | MP3 | Stream copy |
| Opus | OPUS | Stream copy |
| Vorbis | OGG | Stream copy |
| FLAC | FLAC | Stream copy |

MPEG-TS AAC → M4A is covered by the Builder browser smoke test, including the `aac_adtstoasc` path.

### Conversion

| Output | Encoding options |
| --- | --- |
| M4A | FFmpeg native AAC, 128 / 192 / 256 kbps |
| MP3 | LAME 4.0 / `libmp3lame`, 128 / 192 / 256 / 320 kbps, mono or stereo |
| WAV | PCM signed 16-bit little-endian |

For MP3, sources with more than two channels are converted to the selected mono/stereo layout.

Converting a 192 kHz track to M4A resamples it to 96 kHz. MP3 uses 48 kHz. Choose WAV to keep the 192 kHz sample rate when editing.

## Publishing

The Pages workflow validates and builds the app on pushes to `main` and on manual runs, then deploys `dist/` to GitHub Pages. [Pages workflow](.github/workflows/deploy-pages.yml)

Merging a pull request into `main` starts the release workflow. It automatically creates the `v<version>` tag from `app.config.json` and checks both HTML assets before publishing the release. A rerun can finish an incomplete draft for the same commit. Published releases and tags belonging to another commit are preserved. [Release workflow](.github/workflows/release-on-merge.yml)

## Development and build layout

The repository check runs the application and release tests with Node.js. CI uses Node.js 24.


```text
.
├─ src/index.template.html              # Application UI and logic
├─ vendor/ffmpeg/                       # Pinned embedded FFmpeg WASM profile
├─ assets/
│  ├─ favicon.svg
│  ├─ screenshot.png
│  ├─ screenshot-en.png
│  └─ screenshot-mobile.png
├─ app.config.json                      # App metadata and output settings
├─ build-standalone.bat                 # Windows build entry point
├─ build-standalone.ps1                 # Single-HTML builder
├─ build-with-local-ffmpeg.bat          # Development Builder import
├─ import-release-ffmpeg.bat            # Exact v1.10.0 Release ZIP importer
├─ scripts/
│  ├─ check-repository.ps1              # Full source/build validation
│  ├─ verify-standalone.ps1             # Standalone/CSP checks
│  ├─ build-self-extract.ps1            # Compressed single-HTML wrapper
│  ├─ verify-self-extract.ps1           # Byte-for-byte restore check
│  ├─ import-local-ffmpeg.ps1           # Development-only local Builder import
│  └─ import-release-ffmpeg.ps1         # SHA-256 verified Release import
├─ dist/
│  ├─ index.html
│  ├─ index.self-extract.html
│  ├─ dependency-manifest.json
│  ├─ self-extract-manifest.json
│  └─ build-size-report.json
└─ video-audio-extractor.html           # Exact copy of dist/index.html
```

### Build locally

Run on Windows:

```bat
build-standalone.bat
```

The canonical build validates the embedded profile, stream-copy matrix, M4A/WAV/MP3 conversion capabilities, LAME encoder identity, WORKERFS / `file://` support, the pinned Builder v1.10.0 Release provenance, and the runtime network boundary.

Do not edit generated HTML directly. Edit `src/index.template.html` and rebuild.

### Refresh the pinned FFmpeg Release core

The production build uses the following pinned FFmpeg core.

```text
Builder tag: v1.10.0
Asset:       ffmpeg-wasm-video-audio-extractor-v1.10.0.zip
SHA-256:     e7b1f45792b1589b6b7d82f61d0ec3cb06c11e9404e6333d26c5a12bcf216a4f
```

After downloading that exact asset from the Builder Release, verify and import it with:

```bat
import-release-ffmpeg.bat "C:\path\to\ffmpeg-wasm-video-audio-extractor-v1.10.0.zip"
build-standalone.bat
```

The importer rejects a ZIP whose byte count or SHA-256 differs from the pinned Release asset. `vendor/ffmpeg/provenance.json` also records the Release ID, asset ID, corresponding-source archive, BUILDINFO checksum, and exact release commit.

For Builder development only, `build-with-local-ffmpeg.bat` can import a local profile. That path is marked `developmentOnly` and does not satisfy the production repository check.

## Privacy and runtime network protection

The generated app is designed so selected media stays on the device:

- `connect-src 'none'` blocks runtime external connections.
- FFmpeg JavaScript, WebAssembly, and the browser runtime are embedded in the HTML.
- Source `File` / `Blob` data is mounted with WORKERFS instead of copying the complete video into JavaScript memory first.
- The app uses no CDN, remote font, analytics, telemetry, remote API, or runtime dependency check.
- LocalStorage is limited to UI language, last output format, M4A bitrate, MP3 bitrate, and MP3 mono/stereo preference.
- Video/audio bytes, filenames, track metadata, processing history, generated audio, and Blob URLs are not persisted in LocalStorage.

The GitHub Pages version needs the initial HTML request to load the app. After that, selected-video inspection and audio generation remain local to the browser.

## Limitations

- Some WebKit environments cannot read the selected file when the saved HTML is opened via `file://`. If reselecting the file does not help, open the saved HTML in Chrome or Edge, or use the [web demo](https://ttomohisa.github.io/htmlapps-video-audio-extractor/).
- The normal file picker is intended for video input. Selecting an audio-only file is rejected because this tool is specifically for extracting audio from video.
- AC-3 / E-AC-3 are not exposed as unchanged outputs because dedicated compatibility cases are not part of the verified profile matrix.
- Very large or long videos can still be limited by browser/WASM memory, output size, device performance, and available storage even though WORKERFS avoids an initial full-file JavaScript copy.
- Comparing tracks prepares the chosen track locally on demand. Long tracks can take time, and a large or unsupported track may be unavailable for listening. You can still select it for extraction.
- Preview availability depends on whether the browser can play the generated audio format. Saving can still work when inline preview is unavailable.
- Processing is single-threaded and does not require `SharedArrayBuffer` or cross-origin isolation.

## FFmpeg WASM dependency

The embedded processing core comes from `ttomohisa/htmlapps-ffmpeg-wasm-builder` **v1.10.0**, profile `video-audio-extractor`.

| Component | Version / source | Purpose |
| --- | --- | --- |
| FFmpeg | `n9.0.1`, commit `bf1b838f2ab88b4f8fd83443325c782ea0e0f7fa` | Media demuxing, stream copy, decoding and encoding |
| Emscripten | `6.0.6` | WebAssembly toolchain/runtime |
| LAME | `4.0` | MP3 encoding through `libmp3lame` |
| Builder profile | v1.10.0 `video-audio-extractor` | Browser-specific FFmpeg WASM package |

The Builder reports the generated profile license as `LGPL-2.1-or-later`. The exact Release binary asset SHA-256 is `e7b1f45792b1589b6b7d82f61d0ec3cb06c11e9404e6333d26c5a12bcf216a4f`, and the matching corresponding-source archive SHA-256 is `0f087fe1e3992f2a6569849e06f41baff0d492a048d5eb86c09fa4c81c7d1493`.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for license and source-availability details.

## Contributing

Report bugs and propose features in [GitHub Issues](https://github.com/ttomohisa/htmlapps-video-audio-extractor/issues). Build and contribution instructions are in [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Copyright © 2026 ttomohisa

Application source is licensed under the [MIT License](LICENSE). Embedded FFmpeg/LAME components remain subject to their own license terms; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard. Review the separate credits and licenses for bundled software or assets.

## v1.2.3

You can cancel the initial video check. Editing now uses smaller chunks of audio and checks the memory needed for preview and export. Help and confirmation dialogs have larger Close buttons.
