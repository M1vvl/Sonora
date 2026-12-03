/* Emily cover and lyric settings. Legacy preferences are projected through
 * this whitelist so removed visual/media features cannot restart on reopen. */
(function(host, factory) {
  'use strict';
  const value = factory();
  if (typeof module === 'object' && module.exports) module.exports = value;
  else host.PulseMusicVisualSettings = value;
})(typeof window === 'object' ? window : globalThis, function() {
  'use strict';
  const PRESETS = Object.freeze(["cover", "latent"]);
  const DEFAULTS = Object.freeze({
  "preset": "latent",
  "visualEnabled": true,
  "solidLyricBackground": false,
  
  "transportGlass": 0.2,
  "lyricRenderer": "folia",
  "lyricMode": "immersive",
  "lyricLines": 7,
  "translationMode": "current",
  "translationGap": 0.75,
  "translationSize": 0.65,
  "translationOpacity": 0.8,
  "fontFamily": "rounded",
  "fontSize": 20,
  "fontWeight": 650,
  "lyricX": 50,
  "lyricY": 48,
  "lyricRotation": 0,
  "lyricShadow": 1,
  "lyric3D": true,
  "lyricDepth": 32,
  "intensity": 0.85,
  "depth": 0.2,
  "coverResolution": 384,
  "libraryMode": "stage",
  "libraryDynamic": true,
  "libraryWidth": 320,
  "libraryRadius": 20,
  "libraryOpacity": 0.88,
  "fps": 60,
  "lyricProgressEase": 0.18,
  "lyricFeather": 0.055,
  "lyricContextOpacity": 0.54,
  "lyricLineHeight": 1.4,
  "lyricSweep": 0.4,
  "lyricShimmer": 0.25,
  "lyricGlitch": 0,
  "lyricFill": true,
  "lyricContextSpread": 1.4,
  "lyricLetterSpacing": 0,
  "lyricEdgeFade": 0.2,
  "lyricMotionSoftness": 0.72,
  "lyricMotionStyle": "float",
  "lyricGlitchIntensity": 1,
  "lyricGlitchSlice": 0.72,
  "lyricGlitchChroma": 0.86,
  "lyricGlitchRate": 1,
  "lyricGlitchJitter": 0.72,
  "lyricGlowStrength": 0.28,
  "lyricGlowBeat": true,
  "lyricVerticalFloat": true,
  "shelfSize": 0.92,
  "shelfOffsetX": -0.34,
  "shelfOffsetY": -0.2,
  "shelfOffsetZ": 0.12,
  "shelfAngleY": -11,
  "shelfOpacity": 1,
  "shelfBgOpacity": 0.79,
  "shelfDetailOffsetX": 0,
  "shelfDetailOffsetY": 0,
  "shelfDetailOffsetZ": 0,
  "shelfDetailScale": 1.08,
  "shelfDetailAngleX": 0,
  "shelfDetailAngleY": -8,
  "shelfDetailRowGap": 1.14,
  "shelfDetailOpenDuration": 0.6,
  "shelfDetailCloseDuration": 0.18,
  "shelfDetailRowDuration": 0.72,
  "shelfDetailIntroStrength": 1,
  "shelfDetailParallax": 1,
  "shelfSummonOpenDuration": 0.91,
  "shelfSummonCloseDuration": 0.46,
  "shelfSummonSlide": 1.9,
  "shelfSummonStagger": 1,
  "shelfSummonScale": 1,
  "shelfSummonParallax": 1,
  "shelfCameraEnterSpeed": 0.24,
  "shelfCameraExitSpeed": 0.24,
  "point": 1,
  "speed": 1,
  "twist": 0,
  "color": 1.1,
  "scatter": 0,
  "bgFade": 0.2,
  "bloomStrength": 0.62,
  "bloomSize": 2.65,
  "bloom": false,
  "visualTintMode": "cover",
  "visualTintColor": "#9db8cf",
  "lyricTiltX": 0,
  "lyricTiltY": 0,
  "lyricTextureClarity": 1,
  "lyricColorMode": "custom",
  "lyricColor": "#bfe2e8",
  "lyricHighlightMode": "custom",
  "lyricHighlightColor": "#f556a3",
  "lyricGlow": true,
  "lyricGlowLinked": true,
  "lyricGlowColor": "#9db8cf",
  "lyricGlowParticles": false,
  "lyricBackdropAdapt": true,
  "lyricPauseHold": true,
  "lyricCameraLock": false,
  "sourceSchemaVersion": 2,
  "visualScale": 1,
  "lyricScale": 1
});
  const FIELDS = Object.freeze({
    common: [["歌词背景","solidLyricBackground","纯主题底色","toggle"]],
  "lyrics": [
    ["歌词", "lyricRenderer", "歌词样式", {"folia": "流光", "monet": "莫奈", "cadenza": "心象", "partita": "云阶", "claddagh": "回环", "fume": "浮名"}],
    ["歌词", "translationMode", "译文", {"off": "隐藏", "current": "显示"}],
    ["字体与颜色", "fontFamily", "字体", {"serif": "衬线", "rounded": "圆润", "mono": "等宽"}],
    ["字体与颜色", "fontSize", "字号", 14, 64, 1],
    ["字体与颜色", "fontWeight", "字重", 500, 900, 50],
    ["字体与颜色", "translationSize", "译文字号", 0.46, 1.12, 0.05],
    ["字体与颜色", "lyricColor", "歌词颜色", "color"],
    ["字体与颜色", "lyricHighlightColor", "高亮颜色", "color"]
  ],
  "motion": [
    [
      "独立空间",
      "visualScale",
      "背景缩放",
      0.55,
      1.65,
      0.01
    ]
  ],
  "system": [
    [
      "性能",
      "fps",
      "最大帧率",
      15,
      60,
      5
    ]
  ]
});
  const ENUMS = Object.freeze({
  
  "preset": ["cover","latent"],
  "lyricRenderer": ["folia", "monet", "cadenza", "partita", "claddagh", "fume"],
  "lyricMode": [
    "off",
    "single",
    "double",
    "triple",
    "multi",
    "immersive"
  ],
  "translationMode": [
    "off",
    "current",
    "double",
    "multi"
  ],
  "fontFamily": [
    "serif",
    "rounded",
    "mono"
  ],
  "libraryMode": [
    "off",
    "sidebar",
    "stage"
  ],
  "lyricMotionStyle": [
    "float",
    "smooth",
    "glass",
    "quick",
    "shine",
    "glitch"
  ],
  "visualTintMode": [
    "cover",
    "custom"
  ],
  "lyricColorMode": [
    "auto",
    "custom"
  ],
  "lyricHighlightMode": [
    "auto",
    "custom"
  ]
});
  const NUMBERS = Object.freeze({
  "transportGlass": [
    0.2,
    1
  ],
  "lyricLines": [
    3,
    15
  ],
  "translationGap": [
    0.28,
    2.2
  ],
  "translationSize": [
    0.46,
    1.12
  ],
  "translationOpacity": [
    0.2,
    1
  ],
  "fontSize": [
    14,
    64
  ],
  "fontWeight": [
    500,
    900
  ],
  "lyricX": [
    20,
    80
  ],
  "lyricY": [
    20,
    75
  ],
  "lyricRotation": [
    -15,
    15
  ],
  "lyricShadow": [
    0,
    2
  ],
  "lyricDepth": [
    0,
    80
  ],
  "lyricProgressEase": [
    0.04,
    0.5
  ],
  "lyricFeather": [
    0.005,
    0.2
  ],
  "lyricContextOpacity": [
    0.25,
    1
  ],
  "lyricLineHeight": [
    0.72,
    1.8
  ],
  "lyricSweep": [
    0,
    2
  ],
  "lyricShimmer": [
    0,
    2
  ],
  "lyricGlitch": [
    0,
    1
  ],
  "lyricContextSpread": [
    0.6,
    2.4
  ],
  "lyricLetterSpacing": [
    -0.05,
    0.3
  ],
  "lyricEdgeFade": [
    0,
    0.5
  ],
  "lyricMotionSoftness": [
    0.15,
    1.2
  ],
  "lyricGlitchIntensity": [
    0,
    1.5
  ],
  "lyricGlitchSlice": [
    0,
    1.4
  ],
  "lyricGlitchChroma": [
    0,
    1.6
  ],
  "lyricGlitchRate": [
    0.45,
    2.2
  ],
  "lyricGlitchJitter": [
    0,
    1.8
  ],
  "lyricGlowStrength": [
    0,
    0.85
  ],
  "intensity": [
    0,
    2
  ],
  "depth": [
    0,
    1
  ],
  "coverResolution": [
    128,
    384
  ],
  "libraryWidth": [
    260,
    420
  ],
  "libraryRadius": [
    0,
    30
  ],
  "libraryOpacity": [
    0.2,
    1
  ],
  "fps": [
    15,
    60
  ],
  "shelfSize": [
    0.65,
    1.45
  ],
  "shelfOffsetX": [
    -1.2,
    1.2
  ],
  "shelfOffsetY": [
    -0.9,
    0.9
  ],
  "shelfOffsetZ": [
    -0.9,
    0.9
  ],
  "shelfAngleY": [
    -60,
    60
  ],
  "shelfOpacity": [
    0.25,
    1.0
  ],
  "shelfBgOpacity": [
    0.25,
    0.98
  ],
  "shelfDetailOffsetX": [
    -4.8,
    4.8
  ],
  "shelfDetailOffsetY": [
    -3.6,
    3.6
  ],
  "shelfDetailOffsetZ": [
    -3.6,
    3.6
  ],
  "shelfDetailScale": [
    0.72,
    1.35
  ],
  "shelfDetailAngleX": [
    -24.0,
    24.0
  ],
  "shelfDetailAngleY": [
    -28.0,
    28.0
  ],
  "shelfDetailRowGap": [
    0.72,
    1.32
  ],
  "shelfDetailOpenDuration": [
    0.12,
    1.2
  ],
  "shelfDetailCloseDuration": [
    0.08,
    0.8
  ],
  "shelfDetailRowDuration": [
    0.16,
    1.6
  ],
  "shelfDetailIntroStrength": [
    0.0,
    1.8
  ],
  "shelfDetailParallax": [
    0.0,
    1.8
  ],
  "shelfSummonOpenDuration": [
    0.08,
    2.0
  ],
  "shelfSummonCloseDuration": [
    0.08,
    1.6
  ],
  "shelfSummonSlide": [
    0.0,
    4.0
  ],
  "shelfSummonStagger": [
    0.0,
    3.0
  ],
  "shelfSummonScale": [
    0.0,
    3.0
  ],
  "shelfSummonParallax": [
    0.0,
    2.5
  ],
  "shelfCameraEnterSpeed": [
    0.2,
    1.5
  ],
  "shelfCameraExitSpeed": [
    0.2,
    1.5
  ],
  "point": [
    0.2,
    3
  ],
  "speed": [
    0,
    3
  ],
  "twist": [
    0,
    2
  ],
  "color": [
    0.2,
    2
  ],
  "scatter": [
    0,
    2
  ],
  "bgFade": [
    0,
    1
  ],
  "bloomStrength": [
    0,
    2
  ],
  "bloomSize": [
    1,
    5
  ],
  "lyricTiltX": [
    -84,
    84
  ],
  "lyricTiltY": [
    -84,
    84
  ],
  "lyricTextureClarity": [
    0.75,
    2
  ],
  "sourceSchemaVersion": [
    1,
    2
  ],
  "visualScale": [
    0.55,
    1.65
  ],
  "lyricScale": [
    0.55,
    1.65
  ]
});
  const labels = Object.freeze({
  "cover": "Emily 专辑封面", "latent":"隐现"
});
  const fixedCoverFields = new Set([
    'intensity', 'depth', 'coverResolution', 'point', 'speed', 'twist', 'color',
    'scatter', 'bgFade', 'bloomStrength', 'bloomSize', 'bloom', 'visualTintMode', 'visualTintColor'
  ]);
  function normalize(input = {}) {
    const value = {...DEFAULTS};
    if (!input || typeof input !== 'object' || Array.isArray(input)) return value;
    for (const key of Object.keys(value)) {
      if (fixedCoverFields.has(key) || key.startsWith('library') || key.startsWith('shelf')) continue;
      const saved = input[key];
      const candidate = key === 'translationMode' && ['double','multi'].includes(saved) ? 'current'
        : key === 'preset' && saved === 'topography' ? 'latent'
        : key === 'lyricRenderer' && saved === 'original' ? 'monet' : saved;
      if (ENUMS[key]) {
        if (ENUMS[key].includes(candidate)) value[key] = candidate;
      } else if (NUMBERS[key]) {
        if (typeof candidate === 'number' && Number.isFinite(candidate)) {
          value[key] = Math.max(NUMBERS[key][0], Math.min(NUMBERS[key][1], candidate));
        }
      } else if (typeof value[key] === 'boolean') {
        if (typeof candidate === 'boolean') value[key] = candidate;
      } else if (/^#[0-9a-f]{6}$/i.test(candidate || '')) value[key] = candidate.toLowerCase();
    }
    for (const key of ['lyricLines', 'fontWeight', 'coverResolution', 'libraryWidth', 'libraryRadius', 'fps']) {
      value[key] = Math.round(value[key]);
    }
    if (input.lyricMotionStyle === 'stable') value.lyricMotionStyle = 'smooth';
    // Version one used 27 as its untouched default. A version-two user can
    // explicitly select 27 again without the migration changing it on reopen.
    if ((Number(input.sourceSchemaVersion) || 1) < 2 && input.fontSize === 27) value.fontSize = 20;
    if(value.lyricMode === 'off') value.lyricMode = 'immersive';
    value.sourceSchemaVersion = 2;
    // Transport glass is a new setting. The old global glass value is removed.
    if (typeof input.transportGlass === 'number' && Number.isFinite(input.transportGlass)) {
      value.transportGlass = Math.max(.2, Math.min(1, input.transportGlass));
    }
    return value;
  }
  return {DEFAULTS, PRESETS, FIELDS, labels, normalize};
});
