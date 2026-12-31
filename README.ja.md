# 動画から音声抽出 / Video Audio Extractor

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-video-audio-extractor/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-video-audio-extractor/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-16624F)](video-audio-extractor.html)
[![FFmpeg WASM Builder](https://img.shields.io/badge/FFmpeg%20WASM%20Builder-v1.10.0-16624F)](https://github.com/ttomohisa/htmlapps-ffmpeg-wasm-builder/releases/tag/v1.10.0)

[English README](README.md)

動画に入っている音声トラックを1つ選び、選択した動画をサーバーへアップロードせず、ブラウザー内で音声ファイルとして取り出すBrowser Kittyアプリです。対応する音声は元の音質のまま保存でき、M4A / MP3 / WAVへの変換も端末内で行います。

このREADMEは **v1.2.3** の操作を説明しています。公開中の版と配布ファイルは [GitHub Releases](https://github.com/ttomohisa/htmlapps-video-audio-extractor/releases/latest) で確認できます。

## 🚀 デモ

ブラウザーで現在の公開版を開けます。

### [Video Audio ExtractorをGitHub Pagesで開く](https://ttomohisa.github.io/htmlapps-video-audio-extractor/)

GitHub Pagesから最初のHTMLを取得した後、動画解析、音声抽出、変換、プレビュー、出力作成はブラウザー内で行います。選択した動画をアプリからサーバーへアップロードしません。

[![Video Audio Extractor screenshot](assets/screenshot.png)](https://ttomohisa.github.io/htmlapps-video-audio-extractor/)

## 主な機能

- **対応する音声は再エンコードせず抽出** — AAC→M4A、ALAC→M4A、MP3→MP3、Opus→OPUS、Vorbis→OGG、FLAC→FLACは確認済みのストリームコピー経路を使います。
- **M4A / MP3 / WAVへ変換** — AAC、LAME 4.0 MP3、PCM16 WAVへ端末内で変換できます。
- **音声トラックの聴き比べ** — 複数のトラックの同じ位置を試聴して、取り出す音声を選べます。動画に記録されていれば言語やタイトル、標準トラックの情報も表示します。
- **時間範囲の指定** — 波形で必要な区間を選び、その部分を試聴・繰り返し再生してからM4A・MP3・WAVで保存できます。
- **音量調整・ピーク正規化** — 音量を -12 / -6 / +3 / +6 dB だけ変えたり、最大ピークを -1 dBFS にそろえたりできます。
- **大きな動画を最初にJavaScriptへ丸ごと複製しない** — 元の `File` / `Blob` をWORKERFSへマウントし、最初に `File.arrayBuffer()` で動画全体を読み込みません。
- **単一HTMLで利用** — FFmpeg JavaScript、WebAssembly、ブラウザーruntime、UIをstandalone HTMLへ内包します。
- **HTML取得後はオフライン利用可能** — 対応ブラウザーでは保存したHTMLを `file://` で直接開けます。
- **実行時の外部通信なし** — `connect-src 'none'` を含むCSPを使用し、CDN、Analytics、Telemetry、外部フォント、実行時アップデート確認を行いません。
- **PCでもスマートフォンでも1画面で操作** — 動画の選択、形式の指定、結果の保存まで同じ画面で行えます。表示言語はいつでも日本語と英語を切り替えられます。

## すぐ使う

### Webデモを使う

アカウント登録やインストールは不要です。[Webデモ](https://ttomohisa.github.io/htmlapps-video-audio-extractor/)

### 単一HTMLを使う

1. 最新リリースの通常版HTMLをダウンロードします。表示名は `video-audio-extractor.html`、保存されるファイル名は `index.html` です。[通常版HTMLをダウンロード](https://github.com/ttomohisa/htmlapps-video-audio-extractor/releases/latest/download/index.html)
2. 現行のChromeまたはEdgeで開きます。
3. 端末内の動画を選択またはドロップします。
4. 音声が複数ある場合は、取り出す音声を選びます。
5. **元のまま・MP3・M4A・WAV** から保存形式を選びます。
6. 選んだ形式で音声を取り出し、結果を確認して同じ操作欄から保存します。

ローカルサーバーや動画のアップロードは不要です。

### 小さいSelf-extract版を使う

最新リリースの `index.self-extract.html` を保存して開きます。表示名は `video-audio-extractor.self-extract.html` です。`DecompressionStream` で通常版HTMLを端末内で展開します。[自己展開版HTMLをダウンロード](https://github.com/ttomohisa/htmlapps-video-audio-extractor/releases/latest/download/index.self-extract.html)

## 使い方

1. 動画を選択するか、画面にドロップします。キーボードの場合は、Tabで **動画を選択** に移動し、EnterまたはSpaceを押します。確認中に **キャンセル** を押すと動画の選択に戻れます。確認が終わると、ファイル名と音声トラック数が表示されます。トラックが1つなら自動で選ばれます。
2. 音声トラックが複数ある場合は、トラック名の横の **試聴** を押します。プレーヤーで聴きたい位置に移動し、別のトラックの **試聴** を押すと同じ箇所を比較できます。取り出したいトラックは別途選択します。
3. **元のまま・MP3・M4A・WAV** から保存形式を選びます。選んだ形式の説明がその下に表示されます。M4A・MP3のビットレートは音質設定を開いて変更できます。MP3ではモノラルとステレオも選べます。
4. 一部だけ取り出すときや音量を変えたいときは、**範囲・音量を編集** を開きます。トラックを丸ごと使うには **全体** を選びます。**区間を指定** を選ぶと、波形で開始・終了位置を決められます。音量はdB値または **ピークを -1 dBFS に正規化** を選べます。**元のまま** で加工を指定するとWAVに切り替わります。MP3やM4Aへの変更もできます。
5. 必要に応じて出力ファイル名を変更し、選んだ形式で抽出します。例えば **MP3で取り出す** を押すと、同じ操作欄に進み具合と **キャンセル** が表示され、完了すると **MP3を保存** に切り替わります。スマートフォンではスクロール中も画面下部で操作できます。
6. 作成したファイルの名前、元の音声から取り出した範囲、長さを確認します。ブラウザーが対応していれば試聴できます。別の設定で取り出すには、そのまま設定を変更します。次の抽出を準備している間も、**前の結果を保存** から作成済みの音声を元のファイル名で保存できます。

未保存の完成結果がある状態で新しい動画を開く場合は、置き換える前に確認します。

ファイル名欄の変更は次の抽出に適用されます。例えば `lecture.part1.mov` の既定のM4A保存名は `lecture.part1-audio.m4a` です。音量だけを変更した場合の範囲はトラック全体です。時間を指定した場合は元の音声の開始・終了位置が表示され、1秒未満の長さも確認できます。

## 時間範囲と音量の加工について

波形の時間目盛りに沿って開始と終了のつまみを動かします。範囲外は暗く表示され、**選択区間の長さ** で取り出す秒数を確認できます。音を聴いて位置を決めるには、目的の位置に再生カーソルを合わせ、**開始** または **終了** 欄の **再生位置を使う** を押します。時刻を正確に指定するには、秒数、`分:秒`、`時:分:秒` で入力します。秒は小数第3位まで、分・時は整数で指定できます。終了を空欄にすると最後まで取り出します。波形を読み込めない場合も時刻を入力できます。

**選択区間を試聴** を押すと、開始位置から終了位置まで再生されます。**区間を繰り返す** を有効にすると同じ箇所を繰り返し聴けます。**全体に戻す** を押すと、編集欄を開いたままトラック全体を選び直せます。

短い区間だけを編集するときも、トラック全体をいったんPCM16音声に展開します。対象は長さとサンプルレートが分かる、対応形式のモノラルまたはステレオ音声です。展開した音声に加えて、試聴や書き出しに必要な一時メモリを見積もります。上限は **画面幅560 px以下で128 MiB、それより広い場合は256 MiB** です。ブラウザーやFFmpegの内部処理、作成済みのファイルには別途メモリが必要です。

上限を超える場合は、設定を閉じた状態でも理由が表示されます。MP3やM4Aでは、ビットレートを下げるか、WAVに切り替えると見積もりが小さくなることがあります。トラック全体の抽出や変換は引き続き利用できます。編集を設定済みの場合は、範囲を **全体**、音量を **変更しない** に戻してください。

音量を上げると音割れすることがあります。ピーク正規化では音声全体を同じ倍率で調整するため、背景音も大きくなる場合があります。WAVは加工したPCM音声をそのまま保存します。MP3・M4Aは指定したビットレートで端末内でエンコードします。出力サイズの目安には指定した時間範囲と保存形式が反映されます。

## 対応する出力

### 元の音質のまま

| 元の音声 | 出力 | 処理 |
| --- | --- | --- |
| AAC | M4A | ストリームコピー |
| ALAC | M4A | ストリームコピー |
| MP3 | MP3 | ストリームコピー |
| Opus | OPUS | ストリームコピー |
| Vorbis | OGG | ストリームコピー |
| FLAC | FLAC | ストリームコピー |

MPEG-TS AAC → M4Aも、`aac_adtstoasc` を含めBuilderの実ブラウザーsmokeで確認しています。

### 変換

| 出力 | エンコード設定 |
| --- | --- |
| M4A | FFmpegネイティブAAC、128 / 192 / 256 kbps |
| MP3 | LAME 4.0 / `libmp3lame`、128 / 192 / 256 / 320 kbps、モノラル / ステレオ |
| WAV | PCM signed 16-bit little-endian |

MP3では3チャンネル以上の元音声を、選択したモノラル / ステレオへ変換します。

192 kHzの音声を変換すると、M4Aでは96 kHz、MP3では48 kHzになります。編集後も192 kHzを保ちたい場合はWAVを選んでください。

## 公開手順

`main` へのプッシュまたは手動実行で、Pagesワークフローがアプリを検証・ビルドし、`dist/` をGitHub Pagesへデプロイします。[Pagesワークフロー](.github/workflows/deploy-pages.yml)

PRを `main` にマージすると、リリースワークフローが `app.config.json` のバージョンから `v<version>` タグを自動作成し、通常版と自己展開版の両方を確認してリリースを公開します。同じコミットに未完了の下書きがあれば、再実行で公開処理を続けられます。公開済みのリリースと別のコミットのタグは保護されます。[リリースワークフロー](.github/workflows/release-on-merge.yml)

## 開発・ビルド構成

リポジトリ検証ではNode.jsでアプリとリリース処理のテストを実行します。CIはNode.js 24を使用します。


```text
.
├─ src/index.template.html              # UIとアプリロジック
├─ vendor/ffmpeg/                       # 固定済みFFmpeg WASM profile
├─ assets/
│  ├─ favicon.svg
│  ├─ screenshot.png
│  ├─ screenshot-en.png
│  └─ screenshot-mobile.png
├─ app.config.json                      # アプリ情報と出力設定
├─ build-standalone.bat                 # Windowsビルド入口
├─ build-standalone.ps1                 # 単一HTMLビルダー
├─ build-with-local-ffmpeg.bat          # 開発用Builder取り込み
├─ import-release-ffmpeg.bat            # v1.10.0正式Release ZIP取り込み
├─ scripts/
│  ├─ check-repository.ps1              # リポジトリ全体検証
│  ├─ verify-standalone.ps1             # standalone / CSP検証
│  ├─ build-self-extract.ps1            # 圧縮版生成
│  ├─ verify-self-extract.ps1           # 展開後のbyte一致確認
│  ├─ import-local-ffmpeg.ps1           # 開発用ローカルBuilder取り込み
│  └─ import-release-ffmpeg.ps1          # SHA-256検証付きRelease取り込み
├─ dist/
│  ├─ index.html
│  ├─ index.self-extract.html
│  ├─ dependency-manifest.json
│  ├─ self-extract-manifest.json
│  └─ build-size-report.json
└─ video-audio-extractor.html            # dist/index.htmlと完全一致
```

### ローカルビルド

Windowsで次を実行します。

```bat
build-standalone.bat
```

ビルド時に、profile、ストリームコピー対応、M4A / WAV / MP3変換、LAME encoder、WORKERFS / `file://`、Builder v1.10.0正式Release provenance、実行時ネットワーク境界を検証します。

生成HTMLを直接編集せず、`src/index.template.html` を変更して再ビルドします。

### FFmpeg正式Release coreを取り込み直す

ビルドには以下のバージョンとハッシュ値のFFmpegを使用します。

```text
Builder tag: v1.10.0
Asset:       ffmpeg-wasm-video-audio-extractor-v1.10.0.zip
SHA-256:     e7b1f45792b1589b6b7d82f61d0ec3cb06c11e9404e6333d26c5a12bcf216a4f
```

Builder Releaseからこのassetを取得した後、次で検証・取り込みできます。

```bat
import-release-ffmpeg.bat "C:\path\to\ffmpeg-wasm-video-audio-extractor-v1.10.0.zip"
build-standalone.bat
```

ZIPのbyte数またはSHA-256が正式assetと異なる場合は取り込みを中止します。`vendor/ffmpeg/provenance.json` にはRelease ID、asset ID、対応ソースarchive、BUILDINFO checksum、release commitも記録します。

Builder開発中だけは `build-with-local-ffmpeg.bat` でローカルprofileを取り込めます。この経路は `developmentOnly` 扱いで、正式版のrepository checkは通りません。

## プライバシーと実行時通信

選択した動画を端末内に保つため、生成アプリは次の構成です。

- `connect-src 'none'` で実行時の外部接続を遮断します。
- FFmpeg JavaScript、WebAssembly、ブラウザーruntimeをHTMLへ内包します。
- 元動画はWORKERFSへマウントし、最初に動画全体をJavaScriptメモリへ複製しません。
- CDN、外部フォント、Analytics、Telemetry、外部API、実行時dependency checkを使いません。
- LocalStorageへ保存するのはUI言語、最後の出力形式、M4A bitrate、MP3 bitrate、MP3 mono/stereo設定だけです。
- 動画・音声の内容、ファイル名、トラック情報、処理履歴、生成音声、Blob URLはLocalStorageへ保存しません。

GitHub Pages版では最初のHTML取得にはネットワークを使いますが、読み込み後の動画解析・音声生成はブラウザー内で行います。

## 制限事項

- 一部のWebKit環境では、保存したHTMLを `file://` で開くと動画を読み取れないことがあります。ファイルを選び直しても解決しない場合は、保存したHTMLをChromeまたはEdgeで開くか、[Web版](https://ttomohisa.github.io/htmlapps-video-audio-extractor/)をお試しください。
- 通常のファイル選択は動画向けです。音声ファイルだけを選んだ場合は、このツールの用途外として案内します。
- AC-3 / E-AC-3は、現行profileの確認済み互換性matrixに専用ケースがないため、「元のまま」の出力として表示しません。
- WORKERFSで最初の全量コピーを避けても、非常に大きい・長い動画ではWASMメモリ、出力サイズ、端末性能、空き容量の制約を受けます。
- 試聴する音声は、ボタンを押した時点で端末内で準備します。長いトラックでは時間がかかります。容量や形式によって試聴できない場合も、抽出するトラックとして選べます。
- ブラウザーが生成した音声形式を再生できない場合、アプリ内プレビューはできません。その場合でも保存できることがあります。
- 処理はsingle-threadで、`SharedArrayBuffer` やcross-origin isolationを必要としません。

## FFmpeg WASM依存

内包する処理coreは `ttomohisa/htmlapps-ffmpeg-wasm-builder` **v1.10.0** の `video-audio-extractor` profileです。

| コンポーネント | バージョン / source | 用途 |
| --- | --- | --- |
| FFmpeg | `n9.0.1`、commit `bf1b838f2ab88b4f8fd83443325c782ea0e0f7fa` | media解析、ストリームコピー、decode / encode |
| Emscripten | `6.0.6` | WebAssembly toolchain / runtime |
| LAME | `4.0` | `libmp3lame` によるMP3 encoding |
| Builder profile | v1.10.0 `video-audio-extractor` | ブラウザー向けFFmpeg WASM package |

Builder manifestが報告する生成profile licenseは `LGPL-2.1-or-later` です。正式Release binary assetのSHA-256は `e7b1f45792b1589b6b7d82f61d0ec3cb06c11e9404e6333d26c5a12bcf216a4f`、対応ソースarchiveのSHA-256は `0f087fe1e3992f2a6569849e06f41baff0d492a048d5eb86c09fa4c81c7d1493` です。

ライセンスとソース提供情報は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を参照してください。

## Contributing

不具合報告・機能提案は [GitHub Issues](https://github.com/ttomohisa/htmlapps-video-audio-extractor/issues) で受け付けています。開発手順は [CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。

## License

Copyright © 2026 ttomohisa

アプリ本体は [MIT License](LICENSE) です。内包するFFmpeg / LAME等には別のライセンス条件があります。詳細は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を参照してください。

## バージョンとライセンス

ヘルプの「アプリ情報」で、このファイルの版、生成日時（UTC）、本体のライセンス全文とソースコードの入手先を確認できます。画面幅が820px以下のときも同じ場所から開けます。「バージョン情報をコピー」に含まれるのは公開ビルド情報だけです。入力内容やファイル名は含みません。同梱ソフトウェア・素材の利用条件は、各項目の原文と帰属表示をご確認ください。

## v1.2.3

動画を確認している途中でもキャンセルできます。編集時は音声を小分けに処理し、試聴や書き出しに必要なメモリも確認します。ヘルプと確認画面では閉じるボタンを大きくしました。
