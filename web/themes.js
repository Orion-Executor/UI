/* OrionUI theme catalogue + runtime.
   Palettes ported 1:1 from SUQUI's ThemeManager.Builtin (Orion.App) — the same
   accent ramps, surfaces, text tones and Luau syntax colours. The animated
   scenes of SUQUI are intentionally not included: every theme here drives the
   ASCII dot backdrop and the CSS variables defined in style.css. */
(function () {
  'use strict';

  const CATALOG = [
    { name: 'Amethyst', accent: 'A855F7', accentBright: 'C58BFB', accentDim: '7E22CE', accentSubtle: '1A0D24', accentBorder: '3A1C4C', bg: '060408', bar: '08060B', panel: '07050A', surface: '0C0910', raised: '18121E', stroke: '271D30', soft: '16101B', text: 'F3E9F7', muted: 'A99BB1', dim: '685B71', colorSyntax: true },
    { name: 'Halloween', accent: 'FF7518', accentBright: 'FF9A4D', accentDim: 'C2490A', accentSubtle: '2E1405', accentBorder: '5C2B0D', bg: '0C080F', bar: '100B14', panel: '0E0912', surface: '16101B', raised: '241A2C', stroke: '33253D', soft: '1D1525', text: 'F6EEE6', muted: 'B5A3AD', dim: '766675', colorSyntax: true },
    { name: 'Midnight', accent: '9B7BFF', accentBright: 'B8A1FF', accentDim: '6A44D8', accentSubtle: '231A40', accentBorder: '433275', bg: '211E26', bar: '211E26', panel: '282530', surface: '2E2B38', raised: '3A3647', stroke: '3D374D', soft: '2C2738', text: 'FFFFFF', muted: 'D4CEE0', dim: '8E879C' },
    { name: 'Windows 7 Aero', accent: '1B7FD9', accentBright: '42A5F5', accentDim: '0D47A1', accentSubtle: 'D6EAF8', accentBorder: '8CC0E8', bg: 'D2E5F5', bar: 'B8D8F0', panel: 'E4EEF7', surface: 'FFFFFF', raised: 'F2F7FC', stroke: '96B8D6', soft: 'C8DCEF', text: '0C2942', muted: '355670', dim: '6888A0', light: true },
    { name: 'Windows XP Luna', accent: '0055EA', accentBright: '2C85FF', accentDim: '003C9E', accentSubtle: 'D6E5F8', accentBorder: '7F9DB9', bg: 'ECE9D8', bar: '0055EA', panel: 'ECE9D8', surface: 'FFFFFF', raised: 'F7F5EE', stroke: '7F9DB9', soft: 'D0D7E5', text: '000000', muted: '444444', dim: '777777', light: true },
    { name: 'Slate', accent: '22D3EE', accentBright: '67E8F9', accentDim: '0E7490', accentSubtle: '122E38', accentBorder: '1E5260', bg: '202224', bar: '202224', panel: '26292D', surface: '2C3035', raised: '383D44', stroke: '3B424C', soft: '2A3038', text: 'FFFFFF', muted: 'D0D8E0', dim: '88929C' },
    { name: 'Emerald', accent: '34D399', accentBright: '6EE7B7', accentDim: '059669', accentSubtle: '133026', accentBorder: '1E5945', bg: '1E2421', bar: '1E2421', panel: '252D29', surface: '2B3530', raised: '36433D', stroke: '384740', soft: '28332E', text: 'FFFFFF', muted: 'CFDCD5', dim: '87968E' },
    { name: 'Crimson', accent: 'FB7185', accentBright: 'FDA4AF', accentDim: 'E11D48', accentSubtle: '381B22', accentBorder: '662C3A', bg: '241E20', bar: '241E20', panel: '2D2628', surface: '352D30', raised: '44393D', stroke: '4A3C41', soft: '33292D', text: 'FFFFFF', muted: 'DCD0D3', dim: '96878B' },
    { name: 'Amber', accent: 'FBBF24', accentBright: 'FCD34D', accentDim: 'D97706', accentSubtle: '362711', accentBorder: '63481D', bg: '24221E', bar: '24221E', panel: '2D2A25', surface: '35322B', raised: '444037', stroke: '4A453A', soft: '332F27', text: 'FFFFFF', muted: 'DCD6CE', dim: '968E84' },
    { name: 'Monochrome', accent: 'FFFFFF', accentBright: 'FFFFFF', accentDim: '808080', accentSubtle: '242424', accentBorder: '3E3E3E', bg: '1C1C1C', bar: '1C1C1C', panel: '222222', surface: '282828', raised: '333333', stroke: '3A3A3A', soft: '282828', text: 'FFFFFF', muted: 'CCCCCC', dim: '888888' },
    { name: 'Paper', accent: '2B2B2B', accentBright: '000000', accentDim: '666666', accentSubtle: 'F0F0F0', accentBorder: 'D4D4D4', bg: 'FFFFFF', bar: 'FFFFFF', panel: 'FFFFFF', surface: 'FFFFFF', raised: 'F2F2F2', stroke: 'DCDCDC', soft: 'ECECEC', text: '111111', muted: '5C5C5C', dim: '949494', light: true },
    { name: 'Liquid Glass', accent: '5AA9FF', bg: '0B0D11', bar: '16181D', panel: '1B1D23', surface: '121419', raised: '2B2E36', stroke: '3A3E48', soft: '262930', text: 'F7F9FC', muted: 'D6DAE1', dim: 'A7ADB8', colorSyntax: true },
    { name: 'Liquid Glass Light', accent: '0A72F0', bg: 'E9EDF2', bar: 'F3F5F8', panel: 'F7F8FA', surface: 'FCFCFD', raised: 'FFFFFF', stroke: 'CDD3DB', soft: 'E1E5EB', text: '0B0E12', muted: '353D4A', dim: '626B78', light: true },
    { name: 'Mica', accent: '60CDFF', bg: '202020', bar: '202020', panel: '272727', surface: '1C1C1C', raised: '2D2D2D', stroke: '3B3B3B', soft: '2A2A2A', text: 'FFFFFF', muted: 'C5C5C5', dim: '8A8A8A', colorSyntax: true },
    { name: 'Dark', accent: 'FFFFFF', bg: '080808', bar: '0C0C0C', panel: '101010', surface: '0A0A0A', raised: '1A1A1A', stroke: '272727', soft: '151515', text: 'FFFFFF', muted: 'ABABAB', dim: '6B6B6B', colorSyntax: true, accentSubtle: '1B1B1B' },
    { name: 'Tokyo Night', accent: '7AA2F7', bg: '16161E', bar: '16161E', panel: '1A1B26', surface: '1A1B26', raised: '292E42', stroke: '2F3549', soft: '202330', text: 'C0CAF5', muted: 'A9B1D6', dim: '565F89', syntax: ['BB9AF7', '9ECE6A', 'FF9E64', '2AC3DE', '89DDFF'] },
    { name: 'Catppuccin Mocha', accent: 'CBA6F7', bg: '11111B', bar: '11111B', panel: '181825', surface: '1E1E2E', raised: '313244', stroke: '45475A', soft: '262637', text: 'CDD6F4', muted: 'BAC2DE', dim: '6C7086', syntax: ['CBA6F7', 'A6E3A1', 'FAB387', 'F9E2AF', '94E2D5'] },
    { name: 'Catppuccin Latte', accent: '8839EF', bg: 'DCE0E8', bar: 'DCE0E8', panel: 'E6E9EF', surface: 'EFF1F5', raised: 'CCD0DA', stroke: 'BCC0CC', soft: 'D3D7DF', text: '4C4F69', muted: '5C5F77', dim: '8C8FA1', light: true, syntax: ['8839EF', '40A02B', 'FE640B', 'DF8E1D', '179299'] },
    { name: 'Dracula', accent: 'BD93F9', bg: '191A21', bar: '191A21', panel: '21222C', surface: '282A36', raised: '44475A', stroke: '44475A', soft: '2E303C', text: 'F8F8F2', muted: 'C9CAD6', dim: '6272A4', syntax: ['FF79C6', 'F1FA8C', 'BD93F9', '8BE9FD', 'FF79C6'] },
    { name: 'Nord', accent: '88C0D0', bg: '242933', bar: '2E3440', panel: '2E3440', surface: '2E3440', raised: '3B4252', stroke: '434C5E', soft: '353C4A', text: 'ECEFF4', muted: 'D8DEE9', dim: '7B879C', syntax: ['81A1C1', 'A3BE8C', 'B48EAD', '8FBCBB', '81A1C1'] },
    { name: 'Rose Pine', accent: 'C4A7E7', bg: '191724', bar: '191724', panel: '1F1D2E', surface: '1F1D2E', raised: '26233A', stroke: '403D52', soft: '2A2740', text: 'E0DEF4', muted: '908CAA', dim: '6E6A86', syntax: ['31748F', 'F6C177', 'EBBCBA', '9CCFD8', '908CAA'] },
    { name: 'Gruvbox', accent: 'FE8019', bg: '1D2021', bar: '1D2021', panel: '282828', surface: '282828', raised: '3C3836', stroke: '504945', soft: '32302F', text: 'EBDBB2', muted: 'BDAE93', dim: '928374', syntax: ['FB4934', 'B8BB26', 'D3869B', 'FABD2F', '8EC07C'] },
    { name: 'One Dark', accent: '61AFEF', bg: '21252B', bar: '21252B', panel: '21252B', surface: '282C34', raised: '2C313A', stroke: '3E4451', soft: '2C313A', text: 'ABB2BF', muted: '9DA5B4', dim: '5C6370', syntax: ['C678DD', '98C379', 'D19A66', 'E5C07B', '56B6C2'] },
    { name: 'Solarized', accent: '268BD2', bg: '00212B', bar: '002B36', panel: '002B36', surface: '002B36', raised: '073642', stroke: '0E4552', soft: '07323D', text: 'EEE8D5', muted: '93A1A1', dim: '657B83', syntax: ['859900', '2AA198', 'D33682', 'B58900', '93A1A1'] },
    { name: 'Synthwave', accent: 'FF7EDB', bg: '1E1A2B', bar: '1E1A2B', panel: '241B2F', surface: '262335', raised: '34294F', stroke: '49396B', soft: '2E2640', text: 'FFFFFF', muted: 'D7C9F2', dim: '848BBD', syntax: ['FEDE5D', 'FF8B39', 'F97E72', '36F9F6', 'FF7EDB'] },
    { name: 'Sakura', accent: 'E05D8A', bg: 'FBEFF3', bar: 'FBEFF3', panel: 'FFF6F9', surface: 'FFFFFF', raised: 'FCE4EC', stroke: 'F1C9D6', soft: 'F7DDE6', text: '3A2430', muted: '7A5866', dim: 'B394A1', light: true },
    { name: 'Deep Ocean', accent: '4FD1C5', bg: '070D14', bar: '09111A', panel: '0B1520', surface: '0D1824', raised: '16263A', stroke: '1F3347', soft: '13212F', text: 'E6F1F8', muted: '93AFC4', dim: '56738A', syntax: ['82AAFF', 'C3E88D', 'F78C6C', '4FD1C5', '89DDFF'] },
    { name: 'Matrix', accent: '39FF7A', bg: '020503', bar: '030704', panel: '040905', surface: '050B07', raised: '0C1A10', stroke: '143220', soft: '0A170E', text: 'C8FFD8', muted: '6FCF8E', dim: '3D7A52', syntax: ['39FF7A', 'A8FFBF', '7DFFB0', '5CE1A0', '4FA36C'] },
    { name: 'Aurora', accent: '5EEAD4', bg: '03080C', bar: '050B10', panel: '060D13', surface: '070F16', raised: '102028', stroke: '1A3038', soft: '0C1A21', text: 'E4FBF6', muted: '94BDB6', dim: '557A75', colorSyntax: true },
    { name: 'Starfield', accent: '93C5FD', bg: '03040A', bar: '05060E', panel: '060812', surface: '070914', raised: '121628', stroke: '1E2438', soft: '0D1020', text: 'EEF2FF', muted: 'A3AECB', dim: '5E6886', colorSyntax: true },
    { name: 'Digital Rain', accent: '39FF7A', bg: '010402', bar: '020603', panel: '030804', surface: '030905', raised: '0B190F', stroke: '13301E', soft: '08150C', text: 'C8FFD8', muted: '6FCF8E', dim: '3D7A52', syntax: ['39FF7A', 'A8FFBF', '7DFFB0', '5CE1A0', '4FA36C'] },
    { name: 'Ember', accent: 'FB923C', bg: '0A0604', bar: '0D0806', panel: '0F0907', surface: '110A08', raised: '22150F', stroke: '362117', soft: '1A100B', text: 'FFF1E6', muted: 'C9A992', dim: '7E6453', colorSyntax: true },
    { name: 'Olemad', accent: 'E2CB98', bg: '11121A', bar: '14151F', panel: '161722', surface: '181926', raised: '252736', stroke: '2F3144', soft: '1D1F2C', text: 'F1EADB', muted: 'BBB3A2', dim: '7A766C', colorSyntax: true },
    { name: 'Sakura Night', accent: 'FF8FB1', bg: '100A10', bar: '140D14', panel: '160E16', surface: '181018', raised: '2A1A28', stroke: '3A2536', soft: '1F141E', text: 'FCEAF0', muted: 'C9A8B6', dim: '836A76', syntax: ['FF8FB1', 'B5E8A0', 'FFB86C', 'C3A6FF', 'E8B4C8'] },
    { name: 'Winter', accent: '9CD5FF', bg: '070B12', bar: '0A0F17', panel: '0C121B', surface: '0E141E', raised: '1A2433', stroke: '26344A', soft: '141C28', text: 'EEF6FF', muted: 'A8BCD4', dim: '64788F', colorSyntax: true },
    { name: 'Firefly', accent: 'D9F26B', bg: '040907', bar: '060C0A', panel: '070E0B', surface: '08100D', raised: '132219', stroke: '1E3527', soft: '0E1912', text: 'EEF7E4', muted: 'A9BFA0', dim: '66795F', colorSyntax: true },
    { name: 'Abyss', accent: '38BDF8', bg: '020A12', bar: '030D17', panel: '04101B', surface: '05121F', raised: '0E2235', stroke: '18324A', soft: '0A1A29', text: 'E3F4FF', muted: '8FB3CC', dim: '50708A', colorSyntax: true },
    { name: 'Outrun', accent: 'FF2E97', bg: '0B0614', bar: '0E0819', panel: '110A1E', surface: '130B22', raised: '241538', stroke: '3A2156', soft: '1A0F2A', text: 'FFF0FA', muted: 'D6B3E0', dim: '8A6A9E', syntax: ['FF2E97', 'FDE047', 'FF9E5E', '22D3EE', 'C084FC'] },
    { name: 'Lava Lamp', accent: 'FF6B3D', bg: '0E0507', bar: '12070A', panel: '15080B', surface: '170A0D', raised: '2A1418', stroke: '432026', soft: '1E0D11', text: 'FFF0EA', muted: 'D6AFA6', dim: '8A6A62', colorSyntax: true },
    { name: 'Galaxy', accent: 'A78BFA', bg: '04030C', bar: '060510', panel: '080614', surface: '090717', raised: '17132B', stroke: '252040', soft: '100D20', text: 'F1EEFF', muted: 'B0A8D6', dim: '6B6590', colorSyntax: true },
    { name: 'Thunderstorm', accent: '7DD3FC', bg: '06080D', bar: '080B11', panel: '0A0D14', surface: '0C1017', raised: '18202C', stroke: '263142', soft: '121822', text: 'E8F0FA', muted: 'A0AFC2', dim: '5F6D80', colorSyntax: true },
    { name: 'Plexus', accent: '60A5FA', bg: '05070F', bar: '070A13', panel: '090C17', surface: '0A0E1A', raised: '151C30', stroke: '222C46', soft: '0F1424', text: 'EAF1FF', muted: 'A3B1CF', dim: '5F6C8A', colorSyntax: true },
    { name: 'Golden Hour', accent: 'F5B971', bg: '0C0806', bar: '100B08', panel: '120D09', surface: '140E0A', raised: '261C14', stroke: '3D2D20', soft: '1A130E', text: 'FFF5E8', muted: 'D2BBA0', dim: '85735E', colorSyntax: true },
    { name: 'Neon Tokyo', accent: 'FF4FA3', bg: '07060C', bar: '0A0810', panel: '0C0A13', surface: '0E0B16', raised: '1E1A2C', stroke: '302A45', soft: '17132A', text: 'FDF2FA', muted: 'C9B6D6', dim: '7E7194', syntax: ['FF4FA3', '7EF0C4', 'FFB86B', '6CC4FF', 'C59BFF'] },
    { name: 'Northern Lights', accent: '4ADE9B', bg: '040A0E', bar: '060D12', panel: '071015', surface: '081218', raised: '122630', stroke: '1E3842', soft: '0D1C23', text: 'E9FBF4', muted: '9DC2B8', dim: '5A7D77', colorSyntax: true },
    { name: 'Alpine Night', accent: '8EC5FF', bg: '05080F', bar: '070B14', panel: '090D17', surface: '0B101B', raised: '18202F', stroke: '263247', soft: '121A28', text: 'EEF5FF', muted: 'A9B8CE', dim: '65748A', colorSyntax: true },
    { name: 'Misty Forest', accent: '9FD7B4', bg: '05090B', bar: '070C0E', panel: '080E11', surface: '0A1114', raised: '152226', stroke: '22353A', soft: '101B1F', text: 'EAF4F0', muted: 'A4BAB3', dim: '62766F', colorSyntax: true },
    { name: 'Ocean Sunset', accent: 'FF9A5A', bg: '0C0708', bar: '100A0B', panel: '130C0D', surface: '150D0F', raised: '2A1A1C', stroke: '45292B', soft: '1E1214', text: 'FFF2EA', muted: 'D8B9AD', dim: '8E7068', colorSyntax: true },
    { name: 'Milky Way', accent: 'B9A6FF', bg: '05040B', bar: '07060F', panel: '090713', surface: '0A0816', raised: '18152B', stroke: '282340', soft: '110F21', text: 'F3F0FF', muted: 'B4ADD3', dim: '6D678E', colorSyntax: true },
    { name: 'Sir Meme', accent: 'F03CD2', bg: '0C0810', bar: '0F0A14', panel: '120C17', surface: '140D1A', raised: '24182C', stroke: '3A2442', soft: '1C1222', text: 'F8EEF8', muted: 'C8A9C6', dim: '7E6680', colorSyntax: true },
    { name: 'Vaehz', accent: 'EE45F2', bg: '0A0614', bar: '0D0819', panel: '100A1E', surface: '120B22', raised: '221638', stroke: '36224F', soft: '1A1029', text: 'F6EEFF', muted: 'C1A9D9', dim: '7A6893', colorSyntax: true },
    { name: 'True Black', accent: 'F5F5F5', bg: '000000', bar: '000000', panel: '000000', surface: '000000', raised: '121212', stroke: '1F1F1F', soft: '0F0F0F', text: 'FFFFFF', muted: 'A3A3A3', dim: '616161', colorSyntax: true },
  ];

  const hex = (h) => ({ r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) });
  const toHex = (c) => [c.r, c.g, c.b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return toHex({ r: A.r + (B.r - A.r) * t, g: A.g + (B.g - A.g) * t, b: A.b + (B.b - A.b) * t }); };
  const lighten = (c, t) => mix(c, 'FFFFFF', t);
  const darken = (c, t) => mix(c, '000000', t);
  const rgba = (c, a) => { const C = hex(c); return 'rgba(' + C.r + ', ' + C.g + ', ' + C.b + ', ' + a + ')'; };
  const rgbTriple = (c) => { const C = hex(c); return C.r + ', ' + C.g + ', ' + C.b; };
  const hexA = (c, a) => '#' + c + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0').toUpperCase();
  const luma = (c) => { const C = hex(c); return (0.299 * C.r + 0.587 * C.g + 0.114 * C.b) / 255; };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  function toHsv(c) {
    const C = hex(c), r = C.r / 255, g = C.g / 255, b = C.b / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d > 0) {
      if (max === r) h = 60 * (((g - b) / d) % 6);
      else if (max === g) h = 60 * (((b - r) / d) + 2);
      else h = 60 * (((r - g) / d) + 4);
    }
    if (h < 0) h += 360;
    return [h, max <= 0 ? 0 : d / max, max];
  }

  function fromHsv(h, s, v) {
    h = ((h % 360) + 360) % 360;
    s = clamp(s, 0, 1); v = clamp(v, 0, 1);
    const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
    let r, g, b;
    if (h < 60) { r = c; g = x; b = 0; }
    else if (h < 120) { r = x; g = c; b = 0; }
    else if (h < 180) { r = 0; g = c; b = x; }
    else if (h < 240) { r = 0; g = x; b = c; }
    else if (h < 300) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }
    return toHex({ r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 });
  }

  // SUQUI's ColorSyntax ramp: hand-picked tokens used by the dark default themes.
  const FIXED_SYNTAX = ['C792EA', 'A5D6A7', 'F2B482', '7FD4C9', '9AA0AA'];

  function resolve(raw) {
    const light = !!raw.light;
    const accent = raw.accent;
    const accentBright = raw.accentBright || lighten(accent, light ? 0.10 : 0.25);
    const accentDim = raw.accentDim || darken(accent, light ? 0.30 : 0.45);
    const accentSubtle = raw.accentSubtle || (light ? lighten(accent, 0.88) : mix(raw.surface, accent, 0.18));
    const accentBorder = raw.accentBorder || (light ? lighten(accent, 0.60) : mix(raw.surface, accent, 0.45));

    let syntax, fixed = false;
    if (raw.syntax) { syntax = raw.syntax; fixed = true; }
    else if (raw.colorSyntax && !light) { syntax = FIXED_SYNTAX; fixed = true; }
    else {
      const [h, s] = toHsv(accent);
      const syn = (shift, sat, val) => (s < 0.10
        ? mix(raw.muted, raw.text, clamp((val - 0.5) * 2, 0, 1))
        : (light ? fromHsv(h + shift, Math.min(sat + 0.15, 1), 0.58) : fromHsv(h + shift, sat, val)));
      syntax = [syn(0, 0.78, 0.98), syn(28, 0.62, 0.92), syn(-26, 0.70, 0.96), syn(14, 0.45, 1.0), raw.muted];
    }

    const t = Object.assign({}, raw, { light, accent, accentBright, accentDim, accentSubtle, accentBorder, syntaxFixed: fixed });
    t.syntax = { keyword: syntax[0], str: syntax[1], number: syntax[2], type: syntax[3], op: syntax[4] };
    return t;
  }

  function tokens(t) {
    const light = t.light;
    const exec = light ? t.accent : darken(mix(t.accent, '808080', 0.08), 0.28);
    const execTop = mix(exec, t.accent, 0.42);
    const onAccent = luma(t.accent) > 0.62 ? darken(t.accent, 0.92) : 'FFFFFF';
    const rim = light ? t.accent : mix(exec, t.accent, 0.35);
    return {
      '--accent': '#' + t.accent,
      '--accent-bright': '#' + t.accentBright,
      '--accent-dim': '#' + t.accentDim,
      '--accent-subtle': '#' + t.accentSubtle,
      '--accent-border': '#' + t.accentBorder,
      '--accent-rgb': rgbTriple(t.accent),
      '--accent-bright-rgb': rgbTriple(t.accentBright),
      '--accent-dim-rgb': rgbTriple(t.accentDim),
      '--accent-glow': rgba(t.accent, 0.30),
      '--accent-rim': rgba(rim, 0.55),
      '--accent-rim-strong': rgba(rim, 0.8),
      '--on-accent': '#' + onAccent,
      '--execute-top': '#' + execTop,
      '--execute-bottom': '#' + exec,
      '--execute-rgb': rgbTriple(exec),
      '--execute-hover-top': '#' + lighten(execTop, 0.07),
      '--execute-hover-bottom': '#' + lighten(exec, 0.07),
      '--execute-active-top': '#' + darken(execTop, 0.07),
      '--execute-active-bottom': '#' + darken(exec, 0.07),
      '--bg': '#' + t.bg,
      '--bg-rgb': rgbTriple(t.bg),
      '--titlebar': '#' + t.bar,
      '--rail': '#' + mix(t.bar, t.panel, 0.5),
      '--panel': '#' + t.panel,
      '--surface': '#' + t.surface,
      '--surface-raised': '#' + t.raised,
      '--surface-hover': '#' + (light ? darken(t.raised, 0.05) : lighten(t.raised, 0.06)),
      '--stroke': '#' + t.stroke,
      '--stroke-soft': '#' + t.soft,
      '--stroke-strong': '#' + (light ? darken(t.stroke, 0.15) : lighten(t.stroke, 0.12)),
      '--text-bright': '#' + t.text,
      '--text-muted': '#' + t.muted,
      '--text-dim': '#' + t.dim,
      '--shadow-rgb': light ? '24, 20, 32' : '0, 0, 0',
      // Glass fills: SUQUI's material alpha (Dark Transparency 0.32 -> panelA 0.68)
      // so the bright ASCII halftone reads through the panels like SUQUI's.
      '--glass-strong': rgba(t.bar, light ? 0.84 : 0.80),
      '--glass-panel': rgba(mix(t.bar, t.panel, 0.5), light ? 0.62 : 0.68),
      '--glass-card': rgba(t.surface, light ? 0.60 : 0.68),
      '--glass-raised': rgba(t.raised, light ? 0.70 : 0.78),
      '--glass-input': rgba(t.surface, light ? 0.74 : 0.72),
      '--glass-input-hover': rgba(light ? t.surface : lighten(t.surface, 0.05), light ? 0.84 : 0.80),
      '--glass-input-focus': rgba(t.surface, light ? 0.92 : 0.88),
      '--glass-main': rgba(t.panel, light ? 0.60 : 0.68),
      '--glass-topbar': rgba(t.bar, light ? 0.64 : 0.70),
      '--glass-nav': rgba(t.panel, light ? 0.64 : 0.68),
      '--glass-console': rgba(t.panel, light ? 0.60 : 0.68),
      '--glass-editor': rgba(t.surface, light ? 0.62 : 0.70),
      '--glass-statusbar': rgba(t.panel, light ? 0.60 : 0.68),
      '--glass-menu': rgba(t.panel, light ? 0.97 : 0.95),
      '--glass-float': rgba(t.bg, 0.94),
      '--glass-float-header': rgba(t.raised, light ? 0.9 : 0.90),
      '--glass-toast': rgba(t.panel, 0.95),
      '--glass-panel-2': rgba(t.surface, light ? 0.60 : 0.68),
      // Interaction washes and hairlines flip with the theme's luminance.
      '--wash': light ? 'rgba(0, 0, 0, 0.055)' : 'rgba(255, 255, 255, 0.055)',
      '--wash-strong': light ? 'rgba(0, 0, 0, 0.085)' : 'rgba(255, 255, 255, 0.085)',
      '--line-soft': light ? 'rgba(0, 0, 0, 0.075)' : 'rgba(255, 255, 255, 0.045)',
      '--sheen': light ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 255, 255, 0.05)',
      '--sheen-soft': light ? 'rgba(255, 255, 255, 0.40)' : 'rgba(255, 255, 255, 0.03)',
      '--sheen-strong': light ? 'rgba(255, 255, 255, 0.38)' : 'rgba(255, 255, 255, 0.22)',
      '--track': '#' + (light ? mix(t.surface, t.text, 0.16) : mix(t.raised, t.bg, 0.15)),
      '--knob': '#' + (light ? mix(t.text, t.surface, 0.5) : mix(t.dim, t.text, 0.25)),
      '--thumb-a': '#' + (light ? mix(t.surface, t.raised, 0.7) : mix(t.raised, t.surface, 0.35)),
      '--thumb-b': '#' + (light ? t.raised : mix(t.surface, t.bg, 0.5)),
      // Shell gradient and splash glow.
      '--shell-top': '#' + (light ? t.bg : mix(t.bg, t.text, 0.035)),
      '--shell-bottom': '#' + (light ? darken(t.bg, 0.06) : darken(t.bg, 0.25)),
      '--ambient-1': rgba(t.accent, light ? 0.10 : 0.20),
      '--ambient-2': rgba(t.accentBright, light ? 0.07 : 0.10),
      '--splash-glow': rgba(t.accent, light ? 0.22 : 0.30),
      '--splash-glow-2': rgba(t.accentDim, light ? 0.16 : 0.22),
    };
  }

  function monacoPalette(t) {
    const fixed = t.syntaxFixed;
    const sel = fixed ? mix(t.surface, t.accent, 0.30) : t.accentDim;
    return {
      light: t.light,
      keyword: t.syntax.keyword, str: t.syntax.str, number: t.syntax.number, type: t.syntax.type, op: t.syntax.op,
      comment: t.dim, ident: t.text,
      bg: hexA(t.surface, 0), fg: t.text,
      lineBg: hexA(t.raised, lightA(t, 0.42)),
      sel: hexA(sel, 0.55), selInactive: hexA(sel, 0.28), selHighlight: hexA(t.accent, 0.16),
      lineNum: t.dim, lineNumActive: fixed ? t.muted : t.accentBright, cursor: fixed ? t.text : t.accentBright,
      indent: hexA(t.stroke, 0.6), indentActive: t.stroke,
      widgetBg: t.panel, widgetBorder: t.stroke, widgetFg: t.text, widgetSel: t.accentSubtle, widgetHighlight: t.accentBright,
      listHover: t.raised, listActive: t.accentSubtle,
      slider: hexA(t.accent, 0.22), sliderHover: hexA(t.accent, 0.36), sliderActive: hexA(t.accent, 0.5),
      bracketBg: hexA(t.accent, 0.12), bracketBorder: t.accent,
    };
  }
  function lightA(t, a) { return t.light ? a * 0.7 : a; }

  // AsciiScene ink: accent blended 35% toward white (dark themes) or the shell colour (light).
  function ink(t) {
    return hex(mix(t.accent, t.light ? t.bg : 'FFFFFF', 0.35));
  }

  let current = null;

  function apply(name) {
    const t = byName(name);
    const vars = tokens(t);
    const style = document.documentElement.style;
    for (const k in vars) style.setProperty(k, vars[k]);
    style.colorScheme = t.light ? 'light' : 'dark';
    if (document.body) document.body.classList.toggle('theme-light', t.light);
    t.monaco = monacoPalette(t);
    t.ink = ink(t);
    current = t;
    return t;
  }

  const DEFAULT = 'Dark';
  function defaultEntry() { return CATALOG.find((x) => x.name === DEFAULT) || CATALOG[0]; }

  function byName(name) {
    const raw = CATALOG.find((x) => x.name === name) || defaultEntry();
    return resolve(raw);
  }
  function list() { return CATALOG.map(resolve); }
  function currentName() { return current ? current.name : defaultEntry().name; }
  function currentTheme() { return current || resolve(defaultEntry()); }
  function defaultName() { return defaultEntry().name; }

  window.OrionThemes = { list, byName, apply, currentName, currentTheme, defaultName, ink, tokens, monacoPalette, resolve };
})();
