// Hand-authored pixel art for garden decorations.
//
// Each item is an ASCII pixel map: one character per pixel, '.' transparent,
// any other letter looked up in PALETTE. Maps are bottom-aligned and
// left-aligned into the item's sprite box (spriteAtlas SPRITES[key]), so a
// map may be shorter than the box. A real PNG in public/sprites/garden/
// still wins over these when it exists.

export const PALETTE = {
  k: '#4a3424', // outline brown
  w: '#a0714a', // wood
  W: '#c48f5e', // wood light
  v: '#7a5233', // wood dark
  s: '#a9a69c', // stone
  S: '#cfccc2', // stone light
  z: '#7d7a72', // stone dark
  r: '#c8503f', // red
  R: '#e0705c', // red light
  q: '#8f3329', // red dark
  y: '#f2c94c', // yellow
  Y: '#fbe7a0', // yellow light
  o: '#d98a2b', // orange
  b: '#6fa8d6', // blue
  B: '#a9d3ee', // blue light
  n: '#3f6f99', // navy
  g: '#5fa84d', // green
  G: '#8fd16f', // green light
  h: '#3d7a3a', // green dark
  x: '#2b2620', // near black
  e: '#f4f1e8', // white
  m: '#8a8f96', // grey
  M: '#b9bec4', // grey light
  t: '#c4774f', // terracotta
  T: '#e09a6c', // terracotta light
  u: '#8f4f30', // terracotta dark
  p: '#e889a8', // pink
  P: '#f6b8cb', // pink light
  l: '#b48ad9', // lilac
  c: '#d9b46a', // straw
  C: '#ecd391', // straw light
  d: '#5a3b22', // brown dark
  f: '#f0c8a0', // skin
  a: '#e58c3a', // ginger
  A: '#f2b06a', // ginger light
}

export const ITEM_ART = {
  fence: [
    '................',
    '...e.......e....',
    '..eeM.....eeM...',
    '..eeM.....eeM...',
    'eeeeMeeeeeeeMeee',
    'MMeeMMMMMMeeMMMM',
    '..eeM.....eeM...',
    '..eeM.....eeM...',
    '..eeM.....eeM...',
    'eeeeMeeeeeeeMeee',
    'MMeeMMMMMMeeMMMM',
    '..eeM.....eeM...',
    '..eeM.....eeM...',
    '..mmm.....mmm...',
  ],
  path: [
    '................',
    '..SSSs..........',
    '.SSSSSs...SSs...',
    '.sSSSss..SSSss..',
    '..zsssz..sSsszz.',
    '...zzz....zzzz..',
    '................',
  ],
  flowerpot: [
    '......pp........',
    '.....pyPp.......',
    '......pp...pp...',
    '...g...g..pyp...',
    '..ggg..g...pg...',
    '...Ggg.g..gg....',
    '.....Gggggh.....',
    '..TTTTTTTTTTT...',
    '..uuuuuuuuuuu...',
    '...tTtttttttu...',
    '...tTtttttttu...',
    '....tTttttu.....',
    '....tTttttu.....',
    '.....uuuuu......',
  ],
  mushrooms: [
    '...RRRR.........',
    '..RReRRR........',
    '.RRRRReRr.......',
    '.rrrrrrrr...RR..',
    '....eeM....ReRr.',
    '....eeM...rrrrr.',
    '....eeM.....eM..',
    '...eeeMM...eeM..',
  ],
  wateringcan: [
    '........nnn.....',
    '.......n...n....',
    '.b....nbbbbbn...',
    '..b...bBBBBbn...',
    '...b..bBBBBbn...',
    '....bbbBBBBbn...',
    '.....bbBBBbbn...',
    '......bBBBbbn...',
    '......nnnnnnn...',
  ],
  beehive: [
    '......cccc......',
    '....cCCCCCc.....',
    '...dddddddddd...',
    '...cCCCCCCCCc...',
    '..dddddddddddd..',
    '..cCCCCCCCCCCc..',
    '..dddddddddddd..',
    '.cCCCxxxCCCCCCc.',
    '.cCCCxxxCCCCCCc.',
    '.dddddddddddddd.',
    '..wwwwwwwwwwww..',
    '..v..........v..',
  ],
  lantern: [
    '.......x........',
    '......xxx.......',
    '.....xxxxx......',
    '.....xYYYx......',
    '.....xYyyx......',
    '.....xYyyx......',
    '.....xYyyx......',
    '.....xxxxx......',
    '.......x........',
    '.......xm.......',
    '.......xm.......',
    '.......xm.......',
    '.......xm.......',
    '.......xm.......',
    '.......xm.......',
    '.......xm.......',
    '.......xm.......',
    '.......xm.......',
    '.......xm.......',
    '.......xm.......',
    '......xxmm......',
    '.....mmmmmm.....',
  ],
  birdhouse: [
    '.......rr.......',
    '......rRRr......',
    '.....rRRRRr.....',
    '....rRRRRRRr....',
    '...qqqqqqqqqq...',
    '....wWWWWWWv....',
    '....wWWxxWWv....',
    '....wWWxxWWv....',
    '....wWWWWWWv....',
    '....wWWWWWWv....',
    '...vvvvvvvvvv...',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '......vwvv......',
  ],
  signpost: [
    '..WWWWWWWWWWW...',
    '..WwwwwwwwwwWW..',
    '..WwvvwvvwwwWWW.',
    '..WwwwwwwwwwWW..',
    '..vvvvvvvvvvv...',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '......vwvv......',
  ],
  scarecrow: [
    '.......dd.......',
    '......dddd......',
    '......dddd......',
    '....dddddddd....',
    '......CCCC......',
    '......xCxC......',
    '......CCCC......',
    '.......cc.......',
    '.CC.rrrrrrrr.CC.',
    '..crRrrrrrRrrc..',
    '....rRrrrrRr....',
    '....rrrrrrrr....',
    '....nnnnnnnn....',
    '....nn.wv.nn....',
    '....C..wv..C....',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '.......wv.......',
    '......vwvv......',
  ],
  bookstack: [
    '....nnnnnnnn....',
    '....BBBBBBBn....',
    '...rrrrrrrrrr...',
    '...eeeeeeeeer...',
    '...qqqqqqqqqq...',
    '..gggggggggg....',
    '..eeeeeeeeeg....',
    '..hhhhhhhhhh....',
  ],
  bench: [
    '................................',
    '...WWWWWWWWWWWWWWWWWWWWWWWWWW...',
    '...wwwwwwwwwwwwwwwwwwwwwwwwww...',
    '...WWWWWWWWWWWWWWWWWWWWWWWWWW...',
    '...vvvvvvvvvvvvvvvvvvvvvvvvvv...',
    '....x....................x......',
    '.WWWWWWWWWWWWWWWWWWWWWWWWWWWWW..',
    '.wwwwwwwwwwwwwwwwwwwwwwwwwwwww..',
    '.vvvvvvvvvvvvvvvvvvvvvvvvvvvvv..',
    '...x......................x.....',
    '...x......................x.....',
    '..xx.....................xx.....',
  ],
  pond: [
    '......zzzzzzzzzzzzzzzzzz........',
    '...zzzsssnnnnnnnnnnnnnsssz......',
    '..zssnnnbbbbbbbbbbbbbbnnnssz....',
    '.zsnnbbbbBBbbbbbbbbbbbbbbnnsz...',
    '.zsnbbbbbbbbbbbbBBBbbbbbbbnsz...',
    '.zsnbbbbbbbbbbbbbbbbbbbbbbnsz...',
    '..zsnnbbbbbbGGgbbbbbbbbbnnsz....',
    '...zssnnnnnnnnnnnnnnnnnnssz.....',
    '.....zzzzzzzzzzzzzzzzzzzz.......',
  ],
  arch: [
    '..........gGgGgGgGgG............',
    '.......gGpgGgpGgGgpGgG..........',
    '.....gGgPpgGgGgGgPpGgGg.........',
    '....gpPgG..........gGpPg........',
    '...gGpg..............gpGg.......',
    '...Gpg................gpG.......',
    '..gGg..................gGg......',
    '..gwg..................gwg......',
    '..pwG..................Gwp......',
    '..gwg..................gwg......',
    '..Gwp..................pwG......',
    '..gwg..................gwg......',
    '..gwG..................Gwg......',
    '..pwg..................gwp......',
    '..gwg..................gwg......',
    '..Gwg..................gwG......',
    '..gwp..................pwg......',
    '..gwg..................gwg......',
    '..gwG..................Gwg......',
    '..gwg..................gwg......',
    '..hwh..................hwh......',
    '..vwv..................vwv......',
  ],
  tree: [
    '...........hhhhhhhh.............',
    '........hhgggGGggggghh..........',
    '......hhggGGGGGgggrgggh.........',
    '.....hgggGGGGgggggggggghh.......',
    '....hgggGGGggrgggggggggggh......',
    '...hgggGGGgggggggggggrggggh.....',
    '...hggGGgggggggghgggggggggh.....',
    '..hgggGggggrgggggggggggggggh....',
    '..hggGgggggggggggggggggrgggh....',
    '..hggggggggggghgggggggggggggh...',
    '..hgggggrggggggggggggggggggh....',
    '...hggggggggggggggggrgggghh.....',
    '...hhgggggggghggggggggggh.......',
    '.....hhgggggggggggggghhh........',
    '.......hhhhhggggghhhh...........',
    '...........hhvwwhh..............',
    '.............vwW................',
    '.............vwW................',
    '.............vwW................',
    '.............vwW................',
    '.............vwW................',
    '.............vwW................',
    '.............vwW................',
    '............vvwWW...............',
    '...........vvvwwWW..............',
  ],
  bush: [
    '....hhhhhh......',
    '..hhgGGgggh.....',
    '.hgGGggpggghh...',
    'hgGgggggggggh...',
    'hggggpggggPgh...',
    'hgggggggggggh...',
    '.hhggggggghh....',
    '...hhhhhhh......',
  ],
  rock: [
    '.....zzzz.......',
    '...zsSSSszz.....',
    '..zsSSSsssszz...',
    '.zsSSsssssssz...',
    '.zsssssssssszz..',
    '..zzzzzzzzzzz...',
  ],
  birdbath: [
    '.BB.......BB....',
    'SSSSSSSSSSSSSS..',
    'zsBBBBBBBBBBsz..',
    '.zzsssssssszz...',
    '.....zSSz.......',
    '.....sSSs.......',
    '.....sSSs.......',
    '.....sSSs.......',
    '.....sSSs.......',
    '.....sSSs.......',
    '....zsSSsz......',
    '...zzzzzzzz.....',
  ],
  gnome: [
    '.......r........',
    '......rR........',
    '.....rRRr.......',
    '....rRRRRr......',
    '...rrrrrrrr.....',
    '....xfffx.......',
    '....eeeeee......',
    '...beeeeeeb.....',
    '..bbeeeeeebb....',
    '..fbbbbbbbbf....',
    '...bbbbbbbb.....',
    '...dd....dd.....',
  ],
  cat: [
    '..a...a.........',
    '..aa.aa.........',
    '..aAaAa.........',
    '..xAaxA.........',
    '..aAeAa.......a.',
    '...aaa.......a..',
    '..aaaaaaaaaa.a..',
    '.aAAAAAAAAAAaa..',
    '.aAAAAAAAAAAa...',
    '..a.a....a.a....',
  ],
  wheelbarrow: [
    '..............................v.',
    '.............................v..',
    '..rrrrrrrrrrrrrrrrrrrrr.....v...',
    '..rRRRRRRRRRRRRRRRRRRRrvvvvv....',
    '...rRggGgggGggggggRRrr..........',
    '....rrrrrrrrrrrrrrrrr...........',
    '.....v...........vv.............',
    '....xxx.........v..v............',
    '...xmmmx.......v....v...........',
    '...xmxmx........................',
    '...xmmmx........................',
    '....xxx.........................',
  ],
  hedge: [
    '.hhhhhhhhhhhhhh.',
    'hgGGggGgggGGgggh',
    'hgGggggGgggggGgh',
    'hggggGgggggGgggh',
    'hgGgggggGggggggh',
    'hgggggGgggggGggh',
    'hggGgggggGgggggh',
    'hhgggggggggggghh',
    '.hhhhhhhhhhhhhh.',
  ],
  // The reading stack: books finished in this plot's language, drawn by the
  // scene itself (not a catalog item). Tint markers: L = cover in the
  // language colour, D = its dark edge, E = its light edge; the renderer
  // fills them from the plot's language (see TINT_MARKERS). Taller tiers
  // for more books: 1 / 2–3 / 4–5 / 6+.
  ...readStacks(),
}

// Markers the renderer substitutes with shades of an op's `tint`.
export const TINT_MARKERS = ['L', 'D', 'E']

function readStacks() {
  // Bottom-up, alternating offsets so the pile looks hand-stacked.
  const books = [
    ['..LLLLLLLLLLLL..', '..eeeeeeeeeeeD..', '..DDDDDDDDDDDD..'],
    ['...EEEEEEEEEE...', '...eeeeeeeeeL...', '...LLLLLLLLLL...'],
    ['..LLLLLLLLLLL...', '..eeeeeeeeeeD...', '..DDDDDDDDDDD...'],
    ['....EEEEEEEEE...', '....eeeeeeeeL...', '....LLLLLLLLL...'],
  ]
  const out = {}
  for (let tier = 1; tier <= books.length; tier++) {
    out['readstack' + tier] = books.slice(0, tier).reverse().flat()
  }
  return out
}

// Pixels of a map as [x, y, colour] (bottom-aligned into box height h).
// `extra` maps further characters to colours (e.g. tint markers).
export function mapPixels(rows, h, extra = null) {
  const out = []
  const top = h - rows.length
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]
      if (ch === '.' || ch === ' ') continue
      const color = (extra && extra[ch]) || PALETTE[ch]
      if (color) out.push([x, top + y, color])
    }
  })
  return out
}

// Flower species a plot can grow (the language's plant). Display names for
// the Style picker.
export const FLOWER_SPECIES = [
  { key: 'daisy', name: 'Daisy' },
  { key: 'tulip', name: 'Tulip' },
  { key: 'sunflower', name: 'Sunflower' },
  { key: 'rose', name: 'Rose' },
  { key: 'lavender', name: 'Lavender' },
  { key: 'poppy', name: 'Poppy' },
  { key: 'cherry', name: 'Cherry blossom' },
  { key: 'lotus', name: 'Lotus' },
  { key: 'peony', name: 'Peony' },
  { key: 'hibiscus', name: 'Hibiscus' },
  { key: 'carnation', name: 'Carnation' },
  { key: 'iris', name: 'Iris' },
  { key: 'cornflower', name: 'Cornflower' },
  { key: 'chamomile', name: 'Chamomile' },
  { key: 'marigold', name: 'Marigold' },
  { key: 'lily', name: 'Lily' },
  { key: 'orchid', name: 'Orchid' },
  { key: 'bluebell', name: 'Bluebell' },
  { key: 'camellia', name: 'Camellia' },
]

// Ground themes for the Style picker.
export const GROUND_THEMES = [
  { key: 'meadow', name: 'Meadow' },
  { key: 'wildflower', name: 'Wildflowers' },
  { key: 'cottage', name: 'Cottage bed' },
  { key: 'zen', name: 'Zen sand' },
]
