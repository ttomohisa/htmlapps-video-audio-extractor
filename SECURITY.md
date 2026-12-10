# Security Policy

## Supported version

Security fixes target the latest version on the default branch.

## Reporting a vulnerability

Do not publish sensitive vulnerability details in a public issue. Use the repository owner's private security reporting channel when available.

Include:

- Affected commit or version.
- Reproduction steps.
- Expected and actual behavior.
- Security impact.
- A minimal test file when file parsing is involved.

## Trust model

Video Audio Extractor processes media locally. The standalone HTML embeds the FFmpeg runtime and its WebAssembly core. Its Content Security Policy blocks runtime connections with `connect-src 'none'`. The app loads videos selected by the user and saves output through a user-initiated browser download.

## Input files

The app inspects the selected video in a worker and reads it through WORKERFS. Track previews, waveform data and generated audio are temporary. Replacing a source invalidates pending work and releases obsolete Blob URLs. LocalStorage holds only the preferences listed below.

## Dependency review

Before adding or upgrading a package:

- Confirm the package identity and exact version.
- Review the scheduled dependency Issue; never treat an available update as an automatic approval to upgrade.
- Review its license and required notices.
- Inspect the browser bundle and package scripts.
- Confirm every runtime support asset is embedded.
- Refresh the selected lock entry with the dependency scripts; never hand-edit a lock hash to bypass a mismatch.
- Rebuild with a clean cache.
- Test with the network disabled.

## Local data boundary

The application runtime blocks external connections with `connect-src 'none'`. Media bytes and generated output are not persisted. Browser storage is limited to UI language, last output format, AAC bitrate, MP3 bitrate, and MP3 mono/stereo preference. No filename history or media metadata is stored.
