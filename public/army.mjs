// Army-themed pixel art for the dive: the Hunter AFV and the kit buried at each depth.
// Sprites are text grids; each character is one pixel in that sprite's palette.
const K = '#11160c';
const OLIVE = '#4e5b31', DARK = '#3a4424', LIGHT = '#66764a';
const SPRITES = {
  helmet: { palette: { K, G: OLIVE, g: DARK, l: LIGHT }, rows: [
    '    KKKKKK    ',
    '  KKGGgGGGKK  ',
    ' KGGgGGlGGgGK ',
    ' KGlGGgGGGGGK ',
    'KGgGGGGGgGGlGK',
    'KGGGGlGGGGGGGK',
    'KKKKKKKKKKKKKK',
    ' Kg        gK ',
    '  KK      KK  '] },
  rifle: { palette: { K, G: '#3f4a2a', s: '#2b3a3f', b: '#1a1d18', l: '#5d6b40', o: '#9fd0dc' }, rows: [
    '        KKKKKK          ',
    '        KsoosK          ',
    '     KKKKKKKKKKKKKKKKKKK',
    'KKKKKGGGGGGGGGGGKbbbbbbK',
    'KlGGGGGGGGGGGGGGKKKKKKKK',
    'KGGGGKKKGGGKKKKKK       ',
    'KKKKK  KGGK  KbK        ',
    '       KGGK  KbK        ',
    '        KK    K         '] },
  lbv: { palette: { K, G: OLIVE, P: LIGHT, s: DARK }, rows: [
    '  KKK    KKK  ',
    '  KGK    KGK  ',
    '  KGK    KGK  ',
    ' KKGKKKKKKGKK ',
    'KGGGGsGGsGGGGK',
    'KGPPGsGGsGPPGK',
    'KGPPGsGGsGPPGK',
    'KGGGGsGGsGGGGK',
    'KPPGPPGGPPGPPK',
    'KPPGPPGGPPGPPK',
    'KKKKKKKKKKKKKK'] },
  keys: { palette: { K, Y: '#d9b44a', y: '#a8842a', r: '#ff5d8f' }, rows: [
    ' KKK         ',
    'KYYYK        ',
    'KY KYKKKKKKK ',
    'KYYYKYYYYYYYK',
    ' KKK KyKyKyK ',
    'Krr   K K K  ',
    'KrrK         ',
    ' KK          '] },
  specs: { palette: { K, W: '#a9d7e6', w: '#e8f7ff' }, rows: [
    'KKKKKKKKKKKKKKK',
    'KwWWWK   KwWWWK',
    'KWWWWKKKKKWWWWK',
    'KWWWWK   KWWWWK',
    ' KKKK     KKKK '] },
  shampoo: { palette: { K, B: '#4d9de0', b: '#2f6fae', W: '#eef4f6', R: '#ff5d8f' }, rows: [
    '  KKK  ',
    '  KRK  ',
    ' KKKKK ',
    'KBBBBBK',
    'KBWWWBK',
    'KBWRWBK',
    'KBWWWBK',
    'KBBBBbK',
    'KBBBBbK',
    ' KKKKK '] },
  assaultbag: { palette: { K, G: OLIVE, g: DARK, P: LIGHT }, rows: [
    '   KKKKKK   ',
    '  KgGGGGgK  ',
    ' KGGGGGGGGK ',
    'KGGKKKKKKGGK',
    'KGGKPPPPKGGK',
    'KGGKPPPPKGGK',
    'KGGKKKKKKGGK',
    'KGGGGGGGGGGK',
    'KGGPPGGPPGGK',
    'KGGPPGGPPGGK',
    ' KKKKKKKKKK '] },
};

function paint(sprite) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(...sprite.rows.map(r => r.length)); canvas.height = sprite.rows.length;
  const c = canvas.getContext('2d');
  sprite.rows.forEach((row, y) => [...row].forEach((ch, x) => { const col = sprite.palette[ch]; if (col) { c.fillStyle = col; c.fillRect(x, y, 1, 1); } }));
  return canvas;
}
export const itemCanvases = () => Object.fromEntries(Object.entries(SPRITES).map(([k, s]) => [k, paint(s)]));

// Which kit is buried where: shallow helmets and rifles, LBVs below, then lost personal items.
const rand = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const BANDS = [[40, 1000, ['helmet', 'rifle'], 12], [1000, 3000, ['lbv', 'lbv', 'helmet'], 12], [3000, 6950, ['keys', 'specs', 'shampoo', 'assaultbag'], 18]];
export const BURIED = BANDS.flatMap(([from, to, kinds, count], b) => Array.from({ length: count }, (_, i) => {
  const k = b * 100 + i, side = i % 2 ? 1 : 0;
  return { depth: from + (to - from) * (i + rand(k)) / count, kind: kinds[i % kinds.length],
    x: side ? .7 + rand(k + 7) * .24 : .03 + rand(k + 7) * .24, tilt: (rand(k + 3) - .5) * .9 };
}));

// Nicholas's face turns up all the way down, between the kit.
export const FACES = ['outfield', 'night', 'profile', 'grin', 'smirk', 'closeup', 'snooze', 'facepalm', 'dozy', 'stare'];
export const BURIED_FACES = Array.from({ length: 16 }, (_, i) => ({
  depth: 90 + i * 430 + rand(i + 500) * 200, face: FACES[i % FACES.length],
  x: i % 2 ? .66 + rand(i + 510) * .26 : .04 + rand(i + 510) * .26, tilt: (rand(i + 520) - .5) * .5,
}));

// The Hunter AFV, drawn with its tracks resting on y. One unit is s screen pixels. Faces right.
export function hunter(c, x, y, s, tilt = 0, glow = false) {
  c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(tilt); c.scale(s, s);
  const r = (col, a, b, w, h) => { c.fillStyle = col; c.fillRect(a, b, w, h); };
  r('#2a3020', 12, -27, 1, 8);                         // antenna
  r('#151a10', 0, -7, 46, 6); r('#151a10', 1, -8, 44, 1); r('#151a10', 1, -1, 44, 1); // tracks
  for (let i = 0; i < 6; i++) { r('#3b4330', 4 + i * 7, -6, 4, 4); r('#596249', 5 + i * 7, -5, 2, 2); }
  c.fillStyle = '#56633a'; c.beginPath(); c.moveTo(0, -8); c.lineTo(3, -15); c.lineTo(35, -15); c.lineTo(46, -10); c.lineTo(46, -8); c.closePath(); c.fill(); // hull
  r('#6b7a48', 3, -15, 32, 1);
  for (const [a, b, w, h, col] of [[6, -13, 5, 2, '#3d4828'], [16, -11, 6, 2, '#7a6a3e'], [27, -13, 4, 3, '#3d4828'], [38, -11, 4, 2, '#7a6a3e'], [11, -10, 3, 1, '#7a6a3e']]) r(col, a, b, w, h);
  r('#4c5832', 14, -20, 15, 5); r('#64734a', 14, -20, 15, 1); r('#3d4828', 18, -18, 4, 2); // turret
  r('#2a3020', 16, -21, 4, 1);                          // hatch
  r('#2a3020', 29, -19, 16, 1); r('#2a3020', 43, -20, 2, 3); // gun
  r(glow ? '#fff2b0' : '#ffdf85', 45, -11, 1, 2);       // headlight
  c.fillStyle = '#e8eef0'; c.font = '4px VT323'; c.fillText('12A', 7, -9.2);
  c.restore();
}
