// Male pixel ikonice trake telefona (torba, prodavnica, mapa, kuci, alat, prikaz, meni): isti oblik podatka kao
// ikonice predmeta (redovi + paleta, icons.js ih crta), pa je stil isti kao kod predmeta. CISTO: samo podatak.
const K = '#0b0806'; // kontura
const P = { k: K, g: '#d9a441', b: '#7a5a32', w: '#4a3220', s: '#b8bcc4', h: '#5d6270' };

// zupcanik se racuna (rucno nacrtan krug od piksela ispadne kriv): zupci, telo, rupa u sredini, kontura okolo
function gearRows(n = 14) {
  const c = (n - 1) / 2;
  const fill = (x, y) => {
    const dx = x - c,
      dy = y - c,
      r = Math.hypot(dx, dy),
      a = Math.atan2(dy, dx);
    if (r < 1.6) return false;
    return r <= (Math.cos(8 * a) > 0.2 ? c - 0.9 : c - 2.3);
  };
  const rows = [];
  for (let y = 0; y < n; y++) {
    let row = '';
    for (let x = 0; x < n; x++) {
      const near = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([ox, oy]) => fill(x + ox, y + oy));
      row += fill(x, y) ? 's' : near ? 'k' : '.';
    }
    rows.push(row);
  }
  return rows;
}

export const HUD_ICONS = Object.freeze({
  // torba: skrinja sa zlatnom bravom
  bag: {
    rows: [
      '............',
      '..kkkkkkkk..',
      '.kbbbbbbbbk.',
      '.kbwwwwwwbk.',
      'kbbbbbbbbbbk',
      'kggggkkggggk',
      'kbbbbggbbbbk',
      'kbwwwggwwwbk',
      'kbwwwwwwwwbk',
      'kbwwwwwwwwbk',
      'kbbbbbbbbbbk',
      'kkkkkkkkkkkk',
    ],
    palette: P,
  },
  // prodavnica: tezga sa prugastom tendom i zlatnikom
  shop: {
    rows: [
      '............',
      'kkkkkkkkkkkk',
      'krrwwrrwwrrk',
      'krrwwrrwwrrk',
      'kkkkkkkkkkkk',
      '.kb......bk.',
      '.kb.kkkk.bk.',
      '.kb.kggk.bk.',
      '.kb.kggk.bk.',
      '.kb.kkkk.bk.',
      'kkkkkkkkkkkk',
      'kbbbbbbbbbbk',
    ],
    palette: { ...P, r: '#a8402f', w: '#ece4d6' },
  },
  // mapa: pergament sa stazom i crvenim X
  map: {
    rows: [
      'kkkkkkkkkkkk',
      'kppppppppppk',
      'kpggpppprprk',
      'kpgggpppprpk',
      'kppgpppprprk',
      'kpppdppppppk',
      'kppppddppppk',
      'kppppppdpppk',
      'kpdppppppdpk',
      'kppddddddppk',
      'kppppppppppk',
      'kkkkkkkkkkkk',
    ],
    palette: { k: K, p: '#d8c49a', g: '#5f8a4a', r: '#c03e3e', d: '#7a5a32' },
  },
  // kuci (povratak do bunara): kucica
  home: {
    rows: [
      '.....kk.....',
      '....krrk....',
      '...krrrrk...',
      '..krrrrrrk..',
      '.krrrrrrrrk.',
      'kkkkkkkkkkkk',
      '.kwwwwwwwwk.',
      '.kwddwwyywk.',
      '.kwddwwyywk.',
      '.kwddwwwwwk.',
      '.kwddwwwwwk.',
      '.kkkkkkkkkk.',
    ],
    palette: { k: K, r: '#a8402f', w: '#d8c49a', d: '#4a3220', y: '#f0d070' },
  },
  // alat (popravka kapije i kule, unapredjenje): cekic
  tools: {
    rows: [
      '.kkkkkk.....',
      'kssssssk....',
      'kssssssk....',
      '.kkkwwkk....',
      '....kwwk....',
      '.....kwwk...',
      '......kwwk..',
      '.......kwwk.',
      '........kwwk',
      '.........kkk',
      '............',
      '............',
    ],
    palette: { ...P, w: '#9a6a3a' },
  },
  // prikaz B (3D): kocka
  cube: {
    rows: [
      '.....kk.....',
      '...kkllkk...',
      '.kkllllllkk.',
      'kllllllllllk',
      'kmmkkllkkddk',
      'kmmmmkkddddk',
      'kmmmmmkddddk',
      'kmmmmmkddddk',
      'kmmmmmkddddk',
      '.kkmmmkddkk.',
      '...kkmkkk...',
      '.....kk.....',
    ],
    palette: { k: K, l: '#8db8ea', m: '#4f86c6', d: '#2e4a78' },
  },
  // prikaz A (kontroler): dzojped
  pad: {
    rows: [
      '............',
      '............',
      '.kkkkkkkkkk.',
      'kssssssssssk',
      'ksskssssssrk',
      'kskkksssrsrk',
      'ksskssssssrk',
      'kssssssssssk',
      'kssk....kssk',
      '.kk......kk.',
      '............',
      '............',
    ],
    palette: { k: K, s: '#8c867c', r: '#c03e3e' },
  },
  // talenti: zvezda
  star: {
    rows: [
      '.....kk.....',
      '....kggk....',
      '....kggk....',
      'kkkkgggykkkk',
      'kggggggggggk',
      '.kgggggggyk.',
      '..kggggyyk..',
      '..kgggggyk..',
      '.kggggggyyk.',
      '.kggkkkkyyk.',
      'kgkk....kkyk',
      'kk........kk',
    ],
    palette: { k: K, g: '#f0d070', y: '#c08a2c' },
  },
  gear: { rows: gearRows(), palette: P },
});
