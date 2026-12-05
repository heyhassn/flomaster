// Test scenes. Each draws into the running app through window.T (tools/hand.js).
window.SCENES = {
  // the calibration sheet: single strokes, crossings, coats, a filled patch, pools, worn pen
  sheet() { const { draw, fill, curve } = T; T.setSeed(3);
    const C = ['#1e6fe0', '#f0283a', '#1fb561', '#ffe22e', '#f52fc0', '#1b1b1d'];
    C.forEach((c, i) => { const y = 120 + i * 62;
      draw(curve([[40, y], [110, y - 22], [180, y + 18], [260, y - 6]]), { color: c, nib: 'medium', size: 8 }, { speed: 1.2 });
      draw(curve([[290, y], [350, y - 20], [420, y + 16], [500, y - 4]]), { color: c, nib: 'fine', size: 3.5 }, { speed: 1.4 });
      draw(curve([[530, y], [600, y - 20], [680, y + 16], [760, y - 4]]), { color: c, nib: 'broad', size: 20 }, { speed: 1.2 });
      draw(curve([[790, y + 10], [860, y - 22], [930, y + 16], [1010, y - 10]]), { color: c, nib: 'medium', size: 8, wear: .75 }, { speed: 2.6 }); });
    // crossings: every colour over every other
    C.slice(0, 5).forEach((c, i) => draw([[60 + i * 44, 500], [70 + i * 44, 720]], { color: c, nib: 'broad', size: 22 }, { speed: 1.3 }));
    C.slice(0, 5).forEach((c, i) => draw([[30, 530 + i * 40], [290, 536 + i * 40]], { color: c, nib: 'broad', size: 22 }, { speed: 1.3 }));
    // coats of the same ink: 1, 2, 3
    for (let k = 0; k < 3; k++) for (let j = 0; j <= k; j++) draw([[340 + k * 70, 510], [344 + k * 70, 600]], { color: '#1e6fe0', nib: 'broad', size: 40 }, { speed: 1.2 });
    for (let k = 0; k < 3; k++) for (let j = 0; j <= k; j++) draw([[340 + k * 70, 630], [344 + k * 70, 720]], { color: '#f0283a', nib: 'broad', size: 40 }, { speed: 1.2 });
    // filled patches, coloured in by hand
    fill([[580, 500], [760, 500], [760, 720], [580, 720]], { color: '#1e6fe0', nib: 'medium', size: 9 }, { angle: -1.1 });
    fill([[790, 500], [970, 500], [970, 720], [790, 720]], { color: '#f0283a', nib: 'medium', size: 9, wear: .5 }, { angle: -1.2 });
    // a zig-zag in one stroke, and dots where the pen rests
    const z = []; for (let k = 0; k < 9; k++) z.push([1010 + k * 14, k % 2 ? 620 : 510]); draw(z, { color: '#1fb561', nib: 'medium', size: 9 }, { speed: 1.8 });
    [0, 300, 900, 1800].forEach((ms, i) => draw([[1020 + i * 40, 670], [1021 + i * 40, 672]], { color: '#1b1b1d', nib: 'medium', size: 8 }, { rest0: 60 + ms, rest1: ms })); },
  // the primitives seen in the reference photos
  refs() { const { draw, fill, curve, ellipse } = T; T.setSeed(11);
    const BL = '#3f6fd8', RD = '#ee3b3b', OR = '#f9922e', YE = '#fbe53c', GR = '#3fbf62', PK = '#ee45b8', NV = '#3a3fc0', PU = '#7c56d6';
    // 1. a house in thin line: dots where the pen pauses at corners
    draw([[70, 300], [72, 150], [150, 40], [226, 150], [228, 300]], { color: BL, nib: 'fine', size: 4 }, { speed: .9 });
    draw([[72, 150], [226, 150]], { color: BL, nib: 'fine', size: 4 }, { speed: .9 });
    draw([[20, 300], [300, 296]], { color: GR, nib: 'fine', size: 4 }, { speed: 1.1 });
    // 2. squares filled with parallel vertical strokes, two colours meeting on a diagonal
    const sq = (x, y, c1, c2) => { const n = 9, w = 170; for (let k = 0; k < n; k++) { const px = x + 10 + k * (w - 20) / (n - 1), cut = y + w - (k + .5) / n * w;
        draw([[px, y + 8], [px + 1, cut]], { color: c1, nib: 'broad', size: 24 }, { speed: 1.5 }); draw([[px, cut + 4], [px + 1, y + w - 8]], { color: c2, nib: 'broad', size: 24 }, { speed: 1.5 }); } };
    sq(340, 40, RD, OR); sq(540, 40, NV, PK); sq(740, 40, BL, GR);
    // 3. long broad strokes (the fish body): banding and soft overlap steps
    for (let k = 0; k < 9; k++) draw(curve([[960, 50 + k * 19], [1040, 44 + k * 19], [1120, 52 + k * 19], [1180, 48 + k * 19]]), { color: BL, nib: 'broad', size: 26 }, { speed: 1.8 + (k % 3) * .5 });
    // 4. layering, both orders: yellow/orange, blue/yellow, red/blue, pink/green
    const pairs = [[YE, OR], [BL, YE], [RD, BL], [PK, GR], [YE, BL], [OR, PU]];
    pairs.forEach(([a, b], i) => { const x = 60 + i * 190, y = 360;
      draw([[x, y + 40], [x + 150, y + 42]], { color: a, nib: 'broad', size: 34 }, { speed: 1.4 }); draw([[x + 40, y], [x + 42, y + 130]], { color: b, nib: 'broad', size: 34 }, { speed: 1.4 });
      draw([[x + 110, y], [x + 112, y + 130]], { color: b, nib: 'broad', size: 34 }, { speed: 1.4 }); draw([[x, y + 100], [x + 150, y + 102]], { color: a, nib: 'broad', size: 34 }, { speed: 1.4 }); });
    // 5. rings in medium line, a filled round shape, and a worn pen
    for (let k = 0; k < 6; k++) draw(ellipse(150, 630, 30 + k * 13, 30 + k * 13, 60, k), { color: [OR, RD, BL, GR][k % 4], nib: 'medium', size: 5 }, { speed: 1.2 });
    fill(ellipse(420, 630, 90, 80, 40, 0, 6.283), { color: OR, nib: 'broad', size: 22 }, { angle: -1.2, spacing: 17 });
    draw(ellipse(420, 630, 90, 80, 50), { color: OR, nib: 'medium', size: 8 }, { speed: 1.2 });
    fill([[600, 550], [800, 550], [800, 720], [600, 720]], { color: PU, nib: 'medium', size: 10 }, { angle: -.2, spacing: 8 });
    for (let k = 0; k < 4; k++) draw(curve([[860, 570 + k * 40], [960, 560 + k * 40], [1060, 580 + k * 40], [1170, 566 + k * 40]]), { color: [GR, BL, RD, YE][k], nib: 'broad', size: 24, wear: .25 + k * .22 }, { speed: 2.4 }); },
};
