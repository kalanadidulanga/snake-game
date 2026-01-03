import './style.css'

// --- Configuration ---
const GRID_SIZE = 20;
const TILE_COUNT = 20;
const INITIAL_SPEED = 150;
const SPEED_INCREMENT = 2; // Linear speed up
const MIN_SPEED = 80;

// --- State ---
let canvas, ctx;
let score = 0;
let highScore = localStorage.getItem('snake-high-score') || 0;
let snake = [];
let food = { x: 10, y: 10 };
let velocity = { x: 0, y: 0 };
let nextVelocity = { x: 0, y: 0 };
let gameRunning = false;
let gameSpeed = INITIAL_SPEED;
let lastLogicTime = 0;
let audioCtx = null;
let soundEnabled = true;

// --- DOM Elements ---
const scoreEl = document.getElementById('score');
const highScoreEl = document.getElementById('high-score');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMessage = document.getElementById('overlay-message');
const startBtn = document.getElementById('start-btn');
const soundCheck = document.getElementById('sound-check');

// --- Audio Context Helpers ---
function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playSound(type) {
  if (!soundEnabled || !audioCtx) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  if (type === 'eat') {
    // High pitched beep
    osc.type = 'square';
    osc.frequency.setValueAtTime(440, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
  } else if (type === 'over') {
    // Low crash
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(100, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(20, audioCtx.currentTime + 0.5);
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.5);
  } else if (type === 'move') {
    // Very soft click
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(200, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
  }
}

// --- Initialization ---
function init() {
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');

  canvas.width = 400; // 20 * 20
  canvas.height = 400;

  highScoreEl.textContent = highScore;

  // Events
  window.addEventListener('keydown', handleInput);
  startBtn.addEventListener('click', () => {
    initAudio(); // Must be user triggered
    startGame();
  });

  soundCheck.addEventListener('change', (e) => {
    soundEnabled = e.target.checked;
    if (soundEnabled) initAudio();
  });

  // Touch Swipes
  let touchStartX = 0;
  let touchStartY = 0;
  canvas.addEventListener('touchstart', e => {
    touchStartX = e.changedTouches[0].screenX;
    touchStartY = e.changedTouches[0].screenY;
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  canvas.addEventListener('touchend', e => {
    if (!gameRunning) return;
    handleSwipe(touchStartX, touchStartY, e.changedTouches[0].screenX, e.changedTouches[0].screenY);
  }, { passive: false });

  resetGame();
  draw(); // Initial Render
}

function handleSwipe(startX, startY, endX, endY) {
  const dx = endX - startX;
  const dy = endY - startY;

  const threshold = 30;
  if (Math.abs(dx) > Math.abs(dy)) {
    if (Math.abs(dx) > threshold) {
      changeDirection(dx > 0 ? 1 : -1, 0);
    }
  } else {
    if (Math.abs(dy) > threshold) {
      changeDirection(0, dy > 0 ? 1 : -1);
    }
  }
}

function changeDirection(x, y) {
  if (x !== 0 && velocity.x === 0) {
    nextVelocity = { x, y: 0 };
    playSound('move');
  }
  if (y !== 0 && velocity.y === 0) {
    nextVelocity = { x: 0, y };
    playSound('move');
  }
}

function resetGame() {
  snake = [
    { x: 10, y: 10 },
    { x: 10, y: 11 },
    { x: 10, y: 12 },
  ];
  velocity = { x: 0, y: -1 };
  nextVelocity = { x: 0, y: -1 };
  score = 0;
  gameSpeed = INITIAL_SPEED;
  updateScore();
  placeFood();
}

function startGame() {
  if (gameRunning) return;
  resetGame();
  gameRunning = true;
  overlay.classList.remove('visible');
  scoreEl.textContent = "0";

  // Reset Title styles
  overlayTitle.classList.remove('game-over');
  overlayTitle.textContent = "SNAKE";

  lastLogicTime = performance.now();
  requestAnimationFrame(gameLoop);
}

function gameOver() {
  gameRunning = false;
  playSound('over');

  overlayTitle.textContent = "GAME OVER";
  overlayTitle.classList.add('game-over');

  overlayMessage.innerHTML = `FINAL SCORE: ${score}`;
  startBtn.textContent = "► PLAY AGAIN";
  overlay.classList.add('visible');

  if (score > highScore) {
    highScore = score;
    localStorage.setItem('snake-high-score', highScore);
    highScoreEl.textContent = highScore;
  }
}

function handleInput(e) {
  // Prevent default scrolling for arrows
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }

  if (!gameRunning) {
    if (e.code === 'Enter' || e.code === 'Space') {
      initAudio();
      startGame();
    }
    return;
  }

  switch (e.key) {
    case 'ArrowUp': changeDirection(0, -1); break;
    case 'ArrowDown': changeDirection(0, 1); break;
    case 'ArrowLeft': changeDirection(-1, 0); break;
    case 'ArrowRight': changeDirection(1, 0); break;
  }
}

function placeFood() {
  let valid = false;
  while (!valid) {
    food = {
      x: Math.floor(Math.random() * TILE_COUNT),
      y: Math.floor(Math.random() * TILE_COUNT)
    };
    valid = !snake.some(segment => segment.x === food.x && segment.y === food.y);
  }
}

function gameLoop(currentTime) {
  if (!gameRunning) return;
  requestAnimationFrame(gameLoop);

  const deltaTime = currentTime - lastLogicTime;
  if (deltaTime > gameSpeed) {
    lastLogicTime = currentTime;
    update();
    draw(); // Draw synchronized with update for crisp movement
  }
}

function update() {
  velocity = nextVelocity;
  const head = { ...snake[0] };
  head.x += velocity.x;
  head.y += velocity.y;

  // Wrap around logic can be cool for retro, but walls are classic.
  // Walls
  if (head.x < 0 || head.x >= TILE_COUNT || head.y < 0 || head.y >= TILE_COUNT) {
    gameOver();
    return;
  }

  // Self Collision
  if (snake.some(segment => segment.x === head.x && segment.y === head.y)) {
    gameOver();
    return;
  }

  snake.unshift(head);

  // Eat Check
  if (head.x === food.x && head.y === food.y) {
    score += 10;
    playSound('eat');
    updateScore();
    placeFood();
    if (gameSpeed > MIN_SPEED) gameSpeed -= SPEED_INCREMENT;
  } else {
    snake.pop();
  }
}

function updateScore() {
  scoreEl.textContent = score;
}

function draw() {
  // Bg
  // Scanline effect? Maybe too complex for canvas, stick to clean retro
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Grid Lines (Subtle)
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1;
  for (let i = 0; i <= TILE_COUNT; i++) {
    ctx.beginPath();
    ctx.moveTo(i * GRID_SIZE, 0);
    ctx.lineTo(i * GRID_SIZE, canvas.height);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * GRID_SIZE);
    ctx.lineTo(canvas.width, i * GRID_SIZE);
    ctx.stroke();
  }

  // Food
  ctx.fillStyle = '#ff3333'; // Red retro food
  // Pixel style food: a square with a glint?
  let fx = food.x * GRID_SIZE;
  let fy = food.y * GRID_SIZE;

  ctx.shadowBlur = 15;
  ctx.shadowColor = '#ff0000';
  ctx.fillRect(fx + 2, fy + 2, GRID_SIZE - 4, GRID_SIZE - 4);
  ctx.shadowBlur = 0;

  // Snake
  snake.forEach((segment, index) => {
    const x = segment.x * GRID_SIZE;
    const y = segment.y * GRID_SIZE;

    if (index === 0) {
      ctx.fillStyle = '#ccffcc'; // Head is lighter
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#00ff00';
    } else {
      ctx.fillStyle = '#00ff00'; // Modern retro green
      ctx.shadowBlur = 0;
    }

    // Blocky segments
    ctx.fillRect(x + 1, y + 1, GRID_SIZE - 2, GRID_SIZE - 2);

    // Pixel detail (eyes for head)
    if (index === 0) {
      ctx.fillStyle = '#000';
      // Simple eyes based on velocity? 
      // Just generic eyes
      ctx.fillRect(x + 6, y + 6, 2, 2);
      ctx.fillRect(x + 12, y + 6, 2, 2);
    }
  });
}

init();
