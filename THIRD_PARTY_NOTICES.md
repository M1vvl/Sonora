# Third-party notices

## Music playback and external timeline recovery (0.3.30)

QQ media-format candidates and account-scoped playback recovery adapt the supplied MineRadio source. Existing MineRadio GPL notices apply. `CloudMusicTimeline.cs` extends the previously attributed Widdit UI Automation approach to bounded same-process time pairs and additional player processes. It retains the MIT notice and uses no remote credentials or process memory injection.

## Music provider recommendations and profiles (0.3.29)

`src/music/providers/kugou-discovery.cjs` adapts MineRadio's `handleKugouGuessLike` request parameters, reusing the existing Kugou signing core and track mapper. The Qishui home adapter reuses MineRadio's feed and account-library fallback functions in `qishui-core.cjs`. The existing MineRadio GPL-3.0-only notice and license below apply. QQ recommendations use its official metadata endpoints. Public Kugou playlist details parse the official page's bounded JSON array without executing page scripts.

## NetEase authorized playback recovery (0.3.25)

`src/music/netease-playback.cjs` adapts the bounded tier recovery and strict same-track matching workflow from the supplied MineRadio `server.js`. The protocol mappings in `src/music/netease.cjs` also adapt the MIT NeteaseCloudMusicApi song URL modules, with current jyeffect/vivid identifiers checked against the maintainer implementation at https://github.com/NeteaseCloudMusicApiEnhanced/api-enhanced/blob/master/module/song_url_v1.js . Source-relative modules and hashes are recorded in `docs/v025-netease-playback.md`. Existing MineRadio GPL and NetEase API MIT notices continue to apply.

## MineRadio provider adapters (0.3.24)

QQ and Kugou account validation, search, playlists, authorized playback, lyrics and quality mappings derive from the user-provided MineRadio 2.2.0 source. The isolated official login host is adapted to an in-window WebContentsView. Original file paths and hashes are recorded in `src/music/providers/MINERADIO-NOTICE.md`. MineRadio remains GPL-3.0-only with the original license bundled in `assets/licenses/MineRadio-GPL-3.0.txt`.

Qishui Passport helpers, the selected PC API dependency closure and inline authorized-key conversion derive from the same MineRadio source. The source-relative files and original/adapted SHA-256 values are recorded in `assets/music/provider-sdk/qishui/SOURCE.json`. `security_seed.html`, the SDK glue and `bdms.js` retain the supplied bytes and notices. The sandboxed verification host has a restricted owned-session adaptation. React and ReactDOM retain their upstream MIT license headers. The streaming AAC/M4A adapter is an Agent Pulse implementation using the inline API authorization result and bounded MP4 sample metadata. Its box-layout reference is https://github.com/shaka-project/shaka-packager/blob/main/packager/media/formats/mp4/box_definitions.cc . Whole-song memory caching and file downloading from the original player are excluded.

## CloudMusic accessibility timeline and cover palette (0.3.24)

`native/media/CloudMusicTimeline.cs` adapts the read-only UI Automation progress-text approach from Widdit's Now Playing Service, Copyright (c) 2024 Widdit, MIT. The source reference is https://github.com/Widdit/now-playing-service/blob/master/external_programs/AudioService/GetMusicStatus/Helpers/NeteaseMusicHelper.cs and the full MIT notice is included in `assets/licenses/NowPlaying-MIT.txt`. Agent Pulse uses a single bounded STA worker, validates the CloudMusic process and current song window, expires unchanged playing samples, and releases the request when the selected player changes. No application credentials or input injection are used.

`ui/cover-palette.js` adapts MineRadio's cover-change area-bucket sampling approach from `public/js/modules/07-fx/02-accent-background-controls.js`. The compact host samples at most 256 cover pixels once per image load and derives contrast-limited accents for bright and dark glass. The original MineRadio GPL notice listed below continues to apply.

## MineRadio Emily and lyrics modules (0.3.23)

Selected GPL-3.0-only MineRadio 2.2.0 Emily cover and three-dimensional lyric modules are included in `assets/music/source-presets`. The Emily source retains its cover geometry, shader equations, ripple and image-depth functions. Unused visual preset branches and dependencies have been removed. Exact source-relative paths, original and adapted SHA-256 values and modifications are recorded in `source-manifest.json` and `lyrics-source/manifest.json`. Host adapters provide the shared audio graph, local visual clock, bounded neighboring lyric textures, independent lyric space and lifecycle management.

Three.js r128, Copyright 2010-2021 Three.js Authors — MIT. Its local vendor build retains the original notice and the full license is included in `resources/licenses/Three.js-MIT.txt`. The corresponding-source archive includes the selected modules, their adaptation manifests and the host adapters.

Agent Pulse 0.3.21 incorporates adaptations of LibreTV, Kazumi and MineRadio workflow references. The combined application is distributed under AGPL-3.0-or-later (see LICENSE); the original GPL-3.0 components retain their GPL notices, including the permission for combinations with AGPL version 3 in GPL section 13. Prior independently authored compatible modules and third-party components retain their original licenses.

- MineRadio 2.1.0, XxHuberrr and contributors: https://github.com/XxHuberrr/Mineradio-paused — GPL-3.0-only. Its local published application was statically analyzed for account platform workflows, measured SVG connections and capsule visibility. Adaptations are separate bounded components; the full MineRadio app/server and existing user accounts are not bundled or accessed. Original license: resources/licenses/MineRadio-GPL-3.0.txt.
- NeteaseCloudMusicApi 4.32.0 as shipped with the supplied MineRadio application, Binaryify and contributors — MIT. Only the public weapi/eapi transport and selected API request mappings are adapted in src/music; no complete API server, anonymous token store or third-party unlock service is included. Original license: resources/licenses/NeteaseCloudMusicApi-MIT.txt. NetEase services remain subject to their account, region, membership and content availability requirements.
- node-qrcode 1.5.4, Ryan Day and contributors: https://github.com/soldair/node-qrcode — MIT. Locally generates the QR PNG. Original license: resources/licenses/qrcode-MIT.txt.

- qmweb-sign, copyright 2024 Jixun Wu — MIT. The fixed QQ Music zzc/ag-1 request protocol is adapted in `src/music/providers/qq-favorite-transport.cjs`, which retains the complete MIT notice. Upstream revision `15305a3cc39f80eb1646ab2bae46468231765736` at https://github.com/jixunmoe/qmweb-sign . QQ collection request shapes and verification were cross-checked against https://github.com/Yyyangshenghao/simple-music/tree/master/server/lib/qq-web-request.ts and its favorites route. No platform credentials or account data from those projects are included.

- LibreTV 2.21.1, LibreSpark and contributors: https://github.com/LibreSpark/LibreTV — AGPL-3.0-or-later. Modified desktop adaptations: bounded CMS aggregation/search, source/detail normalization, same-title grouping, recommendation requests, progress and source timing. `src/media-stream/libretv-m3u8.cjs` preserves upstream conservative HLS ad group filtering with TypeScript annotations removed and CommonJS exports. `src/media-stream/libretv-codec.cjs` also adapts the bounded H.264 SPS / MP4 codec header parser for truthful per-film source quality measurement. Original license is resources/licenses/LibreTV-AGPL-3.0.txt. No Next.js/React/ArtPlayer server runtime is bundled. Six configurable provider defaults derive from the official historical commit https://github.com/LibreSpark/LibreTV/blob/26ec4e8/js/config.js ; current upstream ships no default providers. These are third-party endpoints, not owned or guaranteed by Agent Pulse or LibreTV.

- Kazumi, Predidit and contributors: https://github.com/Predidit/Kazumi — GPL version 3. The user supplied the source tree and Windows 2.4.2 installation. Modified components: rule execution, network mode definitions, catalog request mapping and episode source resolution, adapted to Electron/JavaScript. iOS, Android and macOS implementations are not included. The original Flutter user interface is not bundled.
- KazumiRules, Predidit and contributors: https://github.com/Predidit/KazumiRules — 18 local rule definitions imported as editable data; original names, versions, selectors, request templates and API configuration retained.
- ech_http 0.2.3: https://pub.dev/packages/ech_http/versions/0.2.3 — MIT. Windows ech_http.dll reused from the user-specified Kazumi installation. Its libcurl, BoringSSL, zlib and certificate notices are included under resources/licenses and resources/native/ech. The bridge uses the published C ABI with independent worker lifetime management.
- hls.js 1.7.4, video-dev contributors: https://github.com/video-dev/hls.js — Apache-2.0. Included as a local dependency, without CDN script loading.
- jsdom, jsdom contributors: https://github.com/jsdom/jsdom — MIT. Loaded only when parsing a rule's HTML; scripts and subresources are disabled.
- libmpv, mpv contributors: https://github.com/mpv-player/mpv — GPL-2.0-or-later / LGPL-2.1-or-later build-dependent components, retaining the original Kazumi DLL. Runtime reports `mpv v0.41.0-1049-g0b7ed670f-dirty`, client API 2.5; SHA-256 `c9ceefa4b313f4081ae42554837950dd28f319990eeb332e654b848c5eaee584`. It is isolated in the Windows helper. Upstream source/build-license details remain available at https://github.com/mpv-player/mpv/tree/0b7ed670f .
- Anime4K, copyright 2019 bloc97: https://github.com/bloc97/Anime4K — MIT. Nine GLSL files from the supplied Kazumi 2.4.2 source; coefficients and pass order are unchanged. Original license is in resources/native/player/shaders/LICENSE and resources/licenses/Anime4K-MIT.txt. The 0.3.15 target-aware derived files change shader metadata conditions only; source coefficients and GPU functions retain upstream bytes and license. Three independent Agent Pulse GPU output shaders set explicit 1080p/1440p/2160p texture bounds. Settings and the Electron host adaptation are separate application modules.
- Electron and Koffi retain their original dependency notices included with the packaged runtime.

The distributable includes resources/corresponding-source.zip containing application source, build scripts, package lock, tests and documentation. It excludes personal logs, local profiles, analysis captures and compiled release history. Build on Windows with `npm ci`, then `npm run dist`. Native audio/media helpers build with the Windows .NET Framework compiler; ech_http.dll may be obtained from the cited upstream package/Kazumi installation. The full dependency sources are available through the exact versions locked in package-lock.json; upstream ech_http source and native dependency notices are linked above.


## MineRadio original Sonic Topography (0.3.40)

`sonic-topography-preset.js` and `sonic-audio-monitor.js` are copied unchanged from the supplied MineRadio source. Their SHA-256 values, original paths and byte counts are recorded under `sonicPorts` in `assets/music/source-presets/source-manifest.json`. The original star-river shader branch, plane geometry and common shaders are retained in the shared renderer. Sonara adapters connect its existing audio analyser, scene clock, bounded settings and lifecycle. The original module attributes its visual algorithm to yin-yizhen/sonic-topography 1.1.1, commit 3ff303e. The existing MineRadio GPL-3.0 notice and corresponding-source distribution apply.

Veyra Liquid Glass: native optical renderer and capture pipeline migrated from the user's Veyra project. See native/liquid-glass/NOTICE.md and migration.json. Vortice, SharpGen and Windows/.NET runtime notices: assets/licenses/veyra.


## Folia Luminous

The immersive lyric style uses the Classic visualizer, GlowWord, timed lyric layout and subtitle components from chthollyphile/folia-major, licensed under AGPL-3.0. The adapted source, build script and lockfile are in scripts/folia. Sonara supplies the playback clock, display settings, shell layout and subtitle position. The bundled React and Motion dependency licenses are in ui/music/folia/NOTICES.txt.
