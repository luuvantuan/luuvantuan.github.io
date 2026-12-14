// Âm thanh tự tạo bằng Web Audio cho các game ở Góc tuổi thơ: tiếng động và nhạc nền tự soạn, không dùng file âm thanh.
(() => {
  if (window.gameSound) return;
  let ac = null, out = null, muted = false, timer = 0, noiseBuf = null;
  try { muted = localStorage.getItem("game-muted") === "1"; } catch {}

  // Trình duyệt chỉ cho phát sau khi người dùng chạm hoặc bấm phím, nên mở khoá ở lần chạm đầu.
  function ctx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ac) { ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : 1; out.connect(ac.destination); }
    if (ac.state !== "running") ac.resume().catch(() => {});
    return ac;
  }
  ["pointerdown", "keydown", "click"].forEach((ev) => document.addEventListener(ev, (e) => {
    if (e.target.closest && e.target.closest(".game-dlg, [data-game-open], [data-tank-open], [data-snake-open], [data-quan-open]")) ctx();
  }, true));

  // Một nốt: tần số, độ dài (giây), kiểu sóng, âm lượng, trượt cao độ, trễ.
  function tone(freq, dur, type = "square", vol = 0.08, slide = 0, delay = 0) {
    if (muted || !ctx()) return;
    const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(v).connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  // Tiếng nổ, tiếng va: nhiễu trắng lọc trầm.
  function noise(dur, vol, cut) {
    if (muted || !ctx()) return;
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(), t = ac.currentTime;
    s.buffer = noiseBuf; f.type = "lowpass"; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(80, t + dur);
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(v).connect(out); s.start(t); s.stop(t + dur);
  }
  const notes = (list, step, type, vol) => list.forEach((f, i) => f && tone(f, step * 1.4, type, vol, 0, i * step));

  // Nhạc nền: hai đoạn ngắn tự soạn, lặp lại. 0 là nghỉ.
  const TUNES = {
    teo: { step: 170, type: "triangle", lead: [523, 0, 659, 784, 0, 659, 587, 0, 523, 0, 587, 659, 0, 523, 440, 0], bass: [131, 175, 196, 131] },
    quan: { step: 260, type: "triangle", lead: [392, 0, 0, 440, 523, 0, 440, 0, 392, 0, 0, 330, 294, 0, 330, 0], bass: [98, 110, 98, 73] },
    snake: { step: 190, type: "triangle", lead: [392, 0, 440, 0, 523, 440, 392, 0, 330, 0, 392, 440, 392, 0, 294, 0], bass: [98, 110, 131, 98] },
    tank: { step: 200, type: "square", lead: [220, 0, 220, 262, 0, 220, 196, 0, 220, 0, 220, 330, 0, 294, 262, 0], bass: [110, 110, 87, 98] },
  };
  function stopMusic() { clearInterval(timer); timer = 0; }
  function music(name) {
    stopMusic();
    const m = TUNES[name];
    if (!m) return;
    let i = 0;
    timer = setInterval(() => {
      // Máy cát-xét đang phát thì nhường, khỏi chồng hai bản nhạc.
      if (muted || document.hidden || document.documentElement.classList.contains("tape-on")) return;
      const k = i++ % m.lead.length;
      if (m.lead[k]) tone(m.lead[k], 0.16, m.type, m.type === "square" ? 0.018 : 0.04);
      if (k % 4 === 0) tone(m.bass[k / 4], 0.3, "triangle", 0.06);
      else if (k % 4 === 2) tone(m.bass[(k - 2) / 4] * 1.5, 0.18, "triangle", 0.035);
    }, m.step);
  }

  const sfx = {
    start: () => notes([392, 523, 659, 784], 0.08, "square", 0.06),
    jump: () => tone(300, 0.16, "square", 0.05, 380),
    jump2: () => tone(480, 0.16, "square", 0.05, 480),
    banana: () => notes([988, 1319], 0.06, "square", 0.05),
    fall: () => { noise(0.25, 0.3, 900); notes([392, 330, 262, 196], 0.14, "triangle", 0.12); },
    best: () => notes([523, 659, 784, 0, 784, 1047], 0.11, "square", 0.06),
    shot: () => { tone(760, 0.09, "square", 0.06, -520); noise(0.07, 0.12, 3000); },
    hit: () => { noise(0.1, 0.2, 2200); tone(260, 0.06, "triangle", 0.08); },
    boom: () => { noise(0.45, 0.45, 1400); tone(140, 0.4, "sawtooth", 0.08, -100); },
    engine: () => tone(70, 0.07, "sawtooth", 0.045, -20),
    wave: () => notes([523, 659, 784], 0.11, "triangle", 0.12),
    over: () => notes([330, 294, 247, 165], 0.2, "triangle", 0.14),
  };

  // Nút 🔊 / 🔇 trên thanh tiêu đề mỗi game, nhớ lựa chọn cho lần sau.
  const paint = () => document.querySelectorAll(".game-mute").forEach((b) => {
    b.textContent = muted ? "🔇" : "🔊"; b.setAttribute("aria-pressed", String(!muted));
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".game-mute");
    if (!b) return;
    muted = !muted;
    try { localStorage.setItem("game-muted", muted ? "1" : "0"); } catch {}
    if (ctx()) out.gain.value = muted ? 0 : 1;
    paint();
    if (!muted) sfx.banana();
    b.closest("dialog")?.querySelector(".game-go")?.focus();
  });
  window.gameSound = { sfx, music, stopMusic, paint };
})();
