// Mặt cười pixel tự vẽ cho Lưu bút, gõ bằng mã kiểu chat ngày xưa. Không dùng hình của hãng nào.
(() => {
  if (window.matCuoi) return;
  const K = "#2a1d14", W = "#ffffff", R = "#d6262b", B = "#3c8fe0", P = "#ff8fa8";
  // Mỗi nét là một ô chữ nhật [x, y, rộng, cao, màu] trên mặt tròn 15×15.
  const eyes = [[4, 4, 2, 2, K], [9, 4, 2, 2, K]];
  const arc = [[3, 9, 1, 1, K], [11, 9, 1, 1, K], [4, 10, 1, 1, K], [10, 10, 1, 1, K], [5, 11, 5, 1, K]];
  const frown = [[5, 9, 5, 1, K], [4, 10, 1, 1, K], [10, 10, 1, 1, K], [3, 11, 1, 1, K], [11, 11, 1, 1, K]];
  const grin = [[3, 8, 9, 1, K], [4, 9, 7, 1, W], [3, 9, 1, 1, K], [11, 9, 1, 1, K], [4, 10, 1, 1, K], [10, 10, 1, 1, K], [5, 10, 5, 1, R], [5, 11, 5, 1, K]];
  const shut = [[3, 5, 1, 1, K], [4, 4, 2, 1, K], [6, 5, 1, 1, K], [8, 5, 1, 1, K], [9, 4, 2, 1, K], [11, 5, 1, 1, K]];
  const flat = [[4, 10, 7, 1, K]];
  const heart = (x, y, c) => [[x, y, 1, 1, c], [x + 2, y, 1, 1, c], [x, y + 1, 3, 1, c], [x + 1, y + 2, 1, 1, c]];
  // [mã gõ, các mã viết khác, nét vẽ, màu mặt]
  const LIST = [
    [":)", [":-)"], [...eyes, ...arc]],
    [":D", [":-D", ":d"], [...eyes, ...grin]],
    [":))", [], [...shut, ...grin]],
    ["=))", [], [...shut, ...grin, [1, 7, 2, 2, B], [12, 7, 2, 2, B]]],
    [";)", [";-)"], [[4, 4, 2, 2, K], [8, 5, 4, 1, K], ...arc]],
    [":P", [":-P", ":p"], [...eyes, [4, 9, 7, 1, K], [7, 10, 3, 2, R]]],
    [":x", [":-x", ":X"], [...heart(3, 3, R), ...heart(9, 3, R), ...arc]],
    [":-*", [":*"], [...eyes, [6, 9, 3, 1, R], [6, 10, 2, 1, R], [6, 11, 3, 1, R], ...heart(11, 8, R)]],
    [':">', [], [...eyes, [2, 7, 3, 2, P], [10, 7, 3, 2, P], [6, 10, 3, 1, K]]],
    ["B-)", ["b-)"], [[2, 4, 11, 1, K], [3, 5, 4, 2, K], [8, 5, 4, 2, K], ...arc]],
    [":|", [":-|"], [...eyes, ...flat]],
    [":-/", [], [...eyes, [4, 11, 2, 1, K], [6, 10, 3, 1, K], [9, 9, 2, 1, K]]],
    [":(", [":-("], [...eyes, ...frown]],
    [":((", [], [...eyes, ...frown, [4, 6, 2, 6, B], [9, 6, 2, 6, B]]],
    ["=((", [], [[1, 2, 5, 1, R], [1, 3, 6, 1, R], [2, 4, 4, 1, R], [3, 5, 2, 1, R], [9, 4, 2, 2, K], ...frown, [10, 6, 1, 3, B]]],
    [":-O", [":O", ":o", ":-o"], [...eyes, [5, 8, 5, 4, K], [6, 9, 3, 2, R]]],
    ["X(", ["x(", "X-("], [[3, 3, 2, 1, K], [5, 4, 2, 1, K], [10, 3, 2, 1, K], [8, 4, 2, 1, K], [4, 5, 2, 2, K], [9, 5, 2, 2, K], ...frown], "#ff7a59"],
    ["I-)", ["i-)"], [[3, 5, 4, 1, K], [8, 5, 4, 1, K], [6, 10, 3, 2, K], [11, 1, 3, 1, B], [12, 2, 1, 1, B], [11, 3, 3, 1, B]]],
    ["O:-)", ["o:-)", "O:)"], [[4, 0, 7, 1, B], [3, 1, 1, 1, B], [11, 1, 1, 1, B], ...eyes, ...arc]],
    ["<3", [], null],
  ];
  // Hình không phải mặt cười: mỗi chuỗi là một hàng 15 ô, chữ cái tra màu trong PAL.
  const PAL = { R: "#e0232e", D: "#97101c", G: "#2f8f3a", Y: "#ffd83d", O: "#e8920c", W: "#ffffff", K: "#2a1d14", N: "#7a4a22", A: "#9a9a96", P: "#ff8fa8", B: "#2c4fa3" };
  const ART = {
    "@};-": ["......RRR......", ".....RDRRR.....", "....RRRDDRR....", "....RDRRDRR....", "....RRDDRRR....", ".....RRRRR.....", "......RRR......", ".......G.......", "..GG...G.......", "..GGGG.G...GG..", "...GGGGG.GGGG..", "......GGGGGG...", ".......GG......", ".......G.......", ".......G......."],
    "%%-": ["...............", "...GG.....GG...", "..GGGG...GGGG..", "..GGGGG.GGGGG..", "...GGGGGGGGG...", ".....GGGGG.....", "......GDG......", ".....GGGGG.....", "...GGGGDGGGG...", "..GGGGGDGGGGG..", "..GGGG.D.GGGG..", "...GG..D..GG...", ".......D.......", "........D......", ".........D....."],
    "~o)": ["....A...A......", ".....A...A.....", "....A...A......", "...............", "..KKKKKKKKKK...", "..KNNNNNNNNKKK.", "..KWWWWWWWWK.K.", "..KWWWWWWWWK.K.", "..KWWWWWWWWKKK.", "...KWWWWWWK....", "....KKKKKK.....", "...............", ".KKKKKKKKKKKK..", "..KKKKKKKKKK..."],
    "(*)": ["...............", ".......O.......", "......OYO......", "......OYO......", ".....OYYYO.....", "OOOOOOYYYOOOOOO", ".OYYYYYYYYYYYO.", "..OYYYYYYYYYO..", "...OYYYYYYYO...", "...OYYYYYYYO...", "..OYYYYOYYYYO..", "..OYYOO.OOYYO..", ".OYOO.....OOYO.", ".OO.........OO."],
    "(qua)": ["...............", "...YY.....YY...", "..Y..Y...Y..Y..", "...YY.Y.Y.YY...", ".....YYYYY.....", ".RRRRRRYRRRRRR.", ".RRRRRRYRRRRRR.", ".YYYYYYYYYYYYY.", "..RRRRRYRRRRR..", "..RRRRRYRRRRR..", "..RRRRRYRRRRR..", "..RRRRRYRRRRR..", "..RRRRRYRRRRR..", "..RRRRRYRRRRR.."],
    "(banh)": [".......Y.......", "......YOY......", ".......O.......", ".......A.......", ".......A.......", "...PPPPPPPPP...", "..PPPPPPPPPPP..", "..PWPPWPPWPPP..", "..WWWWWWWWWWW..", "..NNNNNNNNNNN..", "..WWWWWWWWWWW..", "..NNNNNNNNNNN..", "AAAAAAAAAAAAAAA"],
    "(nang)": [".......O.......", ".O.....O.....O.", "..O.........O..", "....YYYYYYY....", "...YYYYYYYYY...", "...YYYYYYYYY...", "OO.YYYYYYYYY.OO", "...YYYYYYYYY...", "...YYYYYYYYY...", "....YYYYYYY....", "...............", "..O....O....O..", ".O.....O.....O."],
    "(nhac)": ["...............", ".....BBBBBBBBB.", ".....BBBBBBBBB.", ".....B.......B.", ".....B.......B.", ".....B.......B.", ".....B.......B.", ".....B.......B.", ".....B.......B.", "..BBBB....BBBB.", ".BBBBB...BBBBB.", ".BBBBB...BBBBB.", "..BBB.....BBB.."],
    "*-:)": [".....OOOOO.....", "...OOYYYYYOO...", "..OYYWWYYYYYO..", "..OYWYYYYYYYO..", "..OYYYYYYYYYO..", "..OYYYYYYYYYO..", "...OYYYYYYYO...", "....OYYYYYO....", ".....OYYYO.....", ".....AAAAA.....", ".....KKKKK.....", ".....AAAAA.....", "......KKK......"],
    "</3": ["...............", "..RRRR...RRRR..", ".RRRRRR.RRRRRR.", "RRRRRR.RRRRRRRR", "RRRRRRR.RRRRRRR", "RRRRRR.RRRRRRRR", ".RRRR.RRRRRRRR.", "..RRRR.RRRRRR..", "...RRR.RRRRR...", "....R.RRRRR....", ".....R.RRR.....", "......R.R......", ".......R......."],
  };
  Object.keys(ART).forEach((code) => LIST.push([code, code === "@};-" ? ["@>-"] : [], null]));
  const NS = "http://www.w3.org/2000/svg";
  function draw(code) {
    const item = LIST.find((m) => m[0] === code);
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 15 15"); svg.setAttribute("class", "mc");
    svg.setAttribute("shape-rendering", "crispEdges"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", code);
    const rect = ([x, y, w, h, c]) => {
      const r = document.createElementNS(NS, "rect");
      Object.entries({ x, y, width: w, height: h, fill: c }).forEach(([k, v]) => r.setAttribute(k, v));
      svg.append(r);
    };
    if (ART[code]) {
      ART[code].forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ".") rect([x, y, 1, 1, PAL[ch]]); }));
      return svg;
    }
    if (!item[2]) { // trái tim
      [[2, 2, 4], [9, 2, 4], [1, 3, 6], [8, 3, 6], [1, 4, 13], [1, 5, 13], [1, 6, 13], [2, 7, 11], [3, 8, 9], [4, 9, 7], [5, 10, 5], [6, 11, 3], [7, 12, 1]]
        .forEach(([x, y, w]) => rect([x, y, w, 1, R]));
      return svg;
    }
    for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
      const d = Math.hypot(x - 7, y - 7);
      if (d <= 7.3) rect([x, y, 1, 1, d > 6.3 ? "#8a5a00" : item[3] || "#ffd83d"]);
    }
    item[2].forEach(rect);
    return svg;
  }
  // Mã dài xét trước để ":))" không bị hiểu thành ":)".
  const MAP = new Map(LIST.flatMap(([code, alt]) => [code, ...alt].map((a) => [a, code])));
  const RE = new RegExp("(" + [...MAP.keys()].sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&")).join("|") + ")");
  // Đổi một đoạn chữ thành chữ xen mặt cười (chỉ tạo text node và svg, không chèn HTML của khách).
  const render = (text) => String(text).split(RE).map((part, i) => (i % 2 ? draw(MAP.get(part)) : part));
  // Bỏ mã mặt cười, hình (để đếm chữ của lời nhắn không tính icon).
  const strip = (text) => String(text).split(RE).filter((_, i) => i % 2 === 0).join(" ");
  window.matCuoi = { codes: LIST.map((m) => m[0]), all: [...MAP.keys()], draw, render, strip };
})();
