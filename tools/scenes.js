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
};
