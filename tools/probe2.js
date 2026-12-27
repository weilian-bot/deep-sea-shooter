// 打点：预热 N 帧，看波次/等级/状态是否推进（复用 smoke 的 canvas 桩）
const path = require('path');
const DeepSea = require(path.join(__dirname, '..', 'js', 'core.js'));

function makeCtx() {
  const grad = { addColorStop() {} };
  return {
    canvas: null,
    globalAlpha: 1, globalCompositeOperation: 'source-over',
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'top',
    save() {}, restore() {}, beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {}, rect() {},
    fill() {}, stroke() {}, fillRect() {}, clearRect() {}, strokeRect() {},
    translate() {}, rotate() {}, scale() {}, setTransform() {}, transform() {}, drawImage() {},
    fillText() {}, strokeText() {}, measureText() { return { width: 10 }; },
    createLinearGradient() { return grad; }, createRadialGradient() { return grad; }
  };
}
function makeCanvas() {
  const cv = { width: 1080, height: 607, style: {} };
  const ctx = makeCtx();
  cv.getContext = () => ctx;
  return cv;
}

const mainCanvas = makeCanvas();
const store = {};
const game = DeepSea.createGame({
  canvas: mainCanvas, createCanvas: makeCanvas, height: 607,
  storage: { get: k => store[k] || '', set: (k, v) => { store[k] = v; } }
});

game.begin();
let picks = 0;
const N = parseInt(process.argv[2] || '1400', 10);
for (let i = 0; i < N; i++) {
  game.setPointer(540, 1500, true);
  game.update(1 / 60);
  if (game.getState() === 'levelup') {
    if (i === 0 || picks < 99) game.pickCard(0) && picks++;
  }
  if (i % 200 === 0) {
    const w = game.getStats();
    console.log(`f=${i} state=${game.getState()} wave=${w.wave} level=${w.level} timer=${(w.waveTimer || 0).toFixed(1)} enemies=${w.enemies} lives=${w.lives}`);
  }
}
const w = game.getStats();
console.log('END', JSON.stringify({ state: game.getState(), wave: w.wave, level: w.level, picks, enemies: w.enemies, lives: w.lives }));
