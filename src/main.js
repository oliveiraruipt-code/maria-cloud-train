import { sound } from "./audio.js";
import {
  WORLDS,
  TRAINS,
  DIFFICULTIES,
  VH,
  GROUND_Y,
  CLOUD_LINE_Y,
  buildWorldEntities
} from "./levels.js";

const STORAGE_KEY = "maria_cloud_train_save_v1";

function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        totalStars: Number(parsed.totalStars) || 0,
        bestCupcakes: Number(parsed.bestCupcakes) || 0,
        unlockedTrains: Array.isArray(parsed.unlockedTrains) ? parsed.unlockedTrains : ["rosa"],
        selectedWorld: parsed.selectedWorld || "morango",
        selectedTrain: parsed.selectedTrain || "rosa",
        selectedDiff: parsed.selectedDiff || "facil"
      };
    }
  } catch (_) {}
  return {
    totalStars: 0,
    bestCupcakes: 0,
    unlockedTrains: ["rosa"],
    selectedWorld: "morango",
    selectedTrain: "rosa",
    selectedDiff: "facil"
  };
}

function writeSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch (_) {}
}

const save = loadSave();

// DOM
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const hud = document.getElementById("hud");
const hudHearts = document.getElementById("hud-hearts");
const hudWorldLabel = document.getElementById("hud-world-label");
const hudProgressFill = document.getElementById("hud-progress-fill");
const hudProgressTrain = document.getElementById("hud-progress-train");
const hudStars = document.getElementById("hud-stars");
const hudCupcakes = document.getElementById("hud-cupcakes");
const hudFlightFill = document.getElementById("hud-flight-fill");
const hudFlightText = document.getElementById("hud-flight-text");

const touchControls = document.getElementById("touch-controls");
const btnFly = document.getElementById("btn-fly");
const btnDive = document.getElementById("btn-dive");
const btnWhistle = document.getElementById("btn-whistle");
const btnMute = document.getElementById("btn-mute");
const btnPause = document.getElementById("btn-pause");

const menuOverlay = document.getElementById("menu-overlay");
const pauseOverlay = document.getElementById("pause-overlay");
const endOverlay = document.getElementById("end-overlay");

const menuTotalStars = document.getElementById("menu-total-stars");
const menuBestCupcakes = document.getElementById("menu-best-cupcakes");
const worldSelector = document.getElementById("world-selector");
const trainSelector = document.getElementById("train-selector");
const difficultySelector = document.getElementById("difficulty-selector");

const endEmoji = document.getElementById("end-emoji");
const endTitle = document.getElementById("end-title");
const endSubtitle = document.getElementById("end-subtitle");
const endStats = document.getElementById("end-stats");
const btnNextWorld = document.getElementById("btn-next-world");

// Estado do jogo
let viewW = 960;
let scale = 1;

let state = "menu"; // menu | playing | paused | ended
let currentWorld = WORLDS[0];
let currentTrain = TRAINS[0];
let currentDiff = DIFFICULTIES[0];
let entities = null;

const player = {
  x: 120,
  y: GROUND_Y,
  vy: 0,
  onGround: true,
  hearts: 5,
  maxHearts: 5,
  wingFuel: 0,
  invulnTimer: 0,
  rainbowTimer: 0,
  whistleTimer: 0,
  wheelAngle: 0,
  stars: 0,
  cupcakes: 0,
  crossingsCleared: 0,
  aboveCloudsTime: 0
};

let holdFly = false;
let holdDive = false;
let jumpQueued = false;
let flyPuffCooldown = 0;

let particles = [];
let floatTexts = [];
let bgStars = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 197) % 1000,
  y: (i * 89) % 210,
  size: 1.5 + (i % 3),
  twinkle: i * 0.7
}));

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  scale = h / VH;
  viewW = w / scale;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

// Menu builders
function renderMenu() {
  menuTotalStars.textContent = save.totalStars;
  menuBestCupcakes.textContent = save.bestCupcakes;

  worldSelector.innerHTML = "";
  WORLDS.forEach((w) => {
    const btn = document.createElement("button");
    btn.className = `choice-card ${save.selectedWorld === w.id ? "selected" : ""}`;
    btn.innerHTML = `
      <div class="choice-title">${w.icon} ${w.name}</div>
      <div class="choice-desc">${w.desc}</div>
    `;
    btn.onclick = () => {
      save.selectedWorld = w.id;
      writeSave(save);
      renderMenu();
    };
    worldSelector.appendChild(btn);
  });

  trainSelector.innerHTML = "";
  TRAINS.forEach((t) => {
    const unlocked = save.unlockedTrains.includes(t.id);
    const canUnlock = !unlocked && save.totalStars >= t.cost;
    const btn = document.createElement("button");
    btn.className = `choice-card ${save.selectedTrain === t.id ? "selected" : ""} ${!unlocked ? "locked" : ""}`;
    btn.innerHTML = `
      <div class="choice-title">${t.icon} ${t.name}</div>
      <div class="choice-desc">${
        unlocked
          ? t.desc
          : canUnlock
            ? `✨ Toca para desbloquear (${t.cost} ⭐)`
            : `🔒 Precisa de ${t.cost} ⭐`
      }</div>
    `;
    btn.onclick = () => {
      if (unlocked) {
        save.selectedTrain = t.id;
        writeSave(save);
        renderMenu();
      } else if (canUnlock) {
        save.totalStars -= t.cost;
        save.unlockedTrains.push(t.id);
        save.selectedTrain = t.id;
        writeSave(save);
        sound.playRainbow();
        renderMenu();
      }
    };
    trainSelector.appendChild(btn);
  });

  difficultySelector.innerHTML = "";
  DIFFICULTIES.forEach((d) => {
    const btn = document.createElement("button");
    btn.className = `diff-pill ${save.selectedDiff === d.id ? "selected" : ""}`;
    btn.textContent = `${d.icon} ${d.name}`;
    btn.onclick = () => {
      save.selectedDiff = d.id;
      writeSave(save);
      renderMenu();
    };
    difficultySelector.appendChild(btn);
  });
}

function startWorld(worldId) {
  currentWorld = WORLDS.find((w) => w.id === worldId) || WORLDS[0];
  currentTrain = TRAINS.find((t) => t.id === save.selectedTrain) || TRAINS[0];
  currentDiff = DIFFICULTIES.find((d) => d.id === save.selectedDiff) || DIFFICULTIES[0];
  entities = buildWorldEntities(currentWorld, currentDiff);

  player.x = 120;
  player.y = GROUND_Y;
  player.vy = 0;
  player.onGround = true;
  player.maxHearts = currentDiff.hearts;
  player.hearts = currentDiff.hearts;
  player.wingFuel = 35; // Pequeno impulso inicial para experimentar logo!
  player.invulnTimer = 0;
  player.rainbowTimer = 0;
  player.whistleTimer = 0;
  player.wheelAngle = 0;
  player.stars = 0;
  player.cupcakes = 0;
  player.crossingsCleared = 0;
  player.aboveCloudsTime = 0;

  particles = [];
  floatTexts = [];
  holdFly = false;
  holdDive = false;
  jumpQueued = false;

  state = "playing";
  menuOverlay.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  endOverlay.classList.add("hidden");
  hud.classList.remove("hidden");
  touchControls.classList.remove("hidden");

  hudWorldLabel.textContent = `${currentWorld.icon} ${currentWorld.name}`;
  updateHud();
  sound.ensure();
  sound.playWhistle();
  sound.startMusic();
}

function updateHud() {
  hudHearts.textContent = "❤️".repeat(Math.max(0, player.hearts)) + "🤍".repeat(Math.max(0, player.maxHearts - player.hearts));
  const pct = Math.min(100, Math.max(0, (player.x / currentWorld.length) * 100));
  hudProgressFill.style.width = `${pct}%`;
  hudProgressTrain.style.left = `${pct}%`;
  hudStars.textContent = `⭐ ${player.stars}`;
  hudCupcakes.textContent = `🧁 ${player.cupcakes}`;

  const fuelPct = Math.round(Math.max(0, Math.min(100, player.wingFuel)));
  hudFlightFill.style.width = `${fuelPct}%`;
  if (player.y < CLOUD_LINE_Y) {
    hudFlightText.textContent = "☁️✨ Por cima das nuvens!";
  } else if (fuelPct > 5) {
    hudFlightText.textContent = "🪽 Segura VOAR para subir!";
  } else {
    hudFlightText.textContent = "Apanha 🧁 para voar alto!";
  }
}

function spawnParticles(x, y, colors, count = 10, speed = 150, shape = "circle") {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = (0.3 + Math.random() * 0.8) * speed;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 40,
      life: 0.45 + Math.random() * 0.4,
      maxLife: 0.85,
      size: 3 + Math.random() * 4.5,
      color: colors[i % colors.length],
      shape
    });
  }
}

function addFloatText(x, y, text, color = "#ffffff") {
  floatTexts.push({ x, y, text, color, life: 1.15 });
}

function triggerJumpOrFlyStart() {
  if (state !== "playing") return;
  jumpQueued = true;
  holdFly = true;
  btnFly.classList.add("pressed");
}

function releaseFly() {
  holdFly = false;
  btnFly.classList.remove("pressed");
}

function triggerWhistle() {
  if (state !== "playing") return;
  sound.playWhistle();
  player.whistleTimer = 0.65;
  spawnParticles(player.x + 28, player.y - 54, ["#ff5fa2", "#ffd166", "#ffffff"], 7, 110, "heart");
  addFloatText(player.x + 20, player.y - 75, "Chu-Chu! 💕", "#ff5fa2");
}

// Input listeners
window.addEventListener("keydown", (e) => {
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
    e.preventDefault();
    if (!e.repeat) triggerJumpOrFlyStart();
  } else if (e.code === "ArrowDown" || e.code === "KeyS") {
    holdDive = true;
  } else if (e.code === "KeyC") {
    triggerWhistle();
  } else if (e.code === "Escape") {
    if (state === "playing") pauseGame();
    else if (state === "paused") resumeGame();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
    releaseFly();
  } else if (e.code === "ArrowDown" || e.code === "KeyS") {
    holdDive = false;
  }
});

// Touch buttons
btnFly.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  triggerJumpOrFlyStart();
});
window.addEventListener("pointerup", releaseFly);
window.addEventListener("pointercancel", releaseFly);

btnDive.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  holdDive = true;
  btnDive.classList.add("pressed");
});
window.addEventListener("pointerup", () => {
  holdDive = false;
  btnDive.classList.remove("pressed");
});

btnWhistle.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  triggerWhistle();
});

// Tap no canvas (lado direito) também salta/voa!
canvas.addEventListener("pointerdown", (e) => {
  if (state !== "playing") return;
  if (e.clientX >= window.innerWidth * 0.32) {
    triggerJumpOrFlyStart();
  }
});

btnMute.onclick = () => {
  const muted = sound.toggleMute();
  btnMute.textContent = muted ? "🔇" : "🔊";
  if (!muted && state === "playing") sound.startMusic();
};

function pauseGame() {
  if (state !== "playing") return;
  state = "paused";
  sound.stopMusic();
  pauseOverlay.classList.remove("hidden");
}

function resumeGame() {
  if (state !== "paused") return;
  state = "playing";
  pauseOverlay.classList.add("hidden");
  sound.startMusic();
}

btnPause.onclick = pauseGame;
document.getElementById("btn-resume").onclick = resumeGame;
document.getElementById("btn-restart-pause").onclick = () => startWorld(currentWorld.id);
document.getElementById("btn-menu-pause").onclick = goToMenu;

document.getElementById("btn-start").onclick = () => startWorld(save.selectedWorld);
document.getElementById("btn-retry").onclick = () => startWorld(currentWorld.id);
document.getElementById("btn-menu-end").onclick = goToMenu;
btnNextWorld.onclick = () => {
  const idx = WORLDS.findIndex((w) => w.id === currentWorld.id);
  const next = WORLDS[(idx + 1) % WORLDS.length];
  save.selectedWorld = next.id;
  writeSave(save);
  startWorld(next.id);
};

function goToMenu() {
  state = "menu";
  sound.stopMusic();
  hud.classList.add("hidden");
  touchControls.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  endOverlay.classList.add("hidden");
  menuOverlay.classList.remove("hidden");
  renderMenu();
}

function finishGame(won) {
  state = "ended";
  sound.stopMusic();
  holdFly = false;
  holdDive = false;

  save.totalStars += player.stars;
  if (player.cupcakes > save.bestCupcakes) {
    save.bestCupcakes = player.cupcakes;
  }
  writeSave(save);

  hud.classList.add("hidden");
  touchControls.classList.add("hidden");
  endOverlay.classList.remove("hidden");

  if (won) {
    sound.playWin();
    endEmoji.textContent = "🎉🚂🧁";
    endTitle.textContent = `Parabéns, Maria!`;
    endSubtitle.textContent = `Chegaste à estação de ${currentWorld.name}!`;
    btnNextWorld.classList.remove("hidden");
  } else {
    endEmoji.textContent = "🌸🚂";
    endTitle.textContent = "Quase lá, Maria!";
    endSubtitle.textContent = "O comboio descansou um bocadinho. Vamos tentar outra vez?";
    btnNextWorld.classList.add("hidden");
  }

  endStats.innerHTML = `
    <div>⭐ Estrelas<br><strong>+${player.stars}</strong></div>
    <div>🧁 Cupcakes<br><strong>${player.cupcakes}</strong></div>
    <div>🚧 Passagens<br><strong>${player.crossingsCleared}</strong></div>
  `;
}

// Update loop
function update(dt) {
  if (state !== "playing") return;

  const boostMult = player.rainbowTimer > 0 ? 1.38 : 1.0;
  const moveSpeed = currentDiff.speed * boostMult;
  player.x += moveSpeed * dt;
  player.wheelAngle += (moveSpeed * dt) / 14;

  if (player.invulnTimer > 0) player.invulnTimer -= dt;
  if (player.rainbowTimer > 0) player.rainbowTimer -= dt;
  if (player.whistleTimer > 0) player.whistleTimer -= dt;
  if (flyPuffCooldown > 0) flyPuffCooldown -= dt;

  // Salto inicial
  if (jumpQueued) {
    jumpQueued = false;
    if (player.onGround) {
      player.vy = -510;
      player.onGround = false;
      sound.playJump();
      spawnParticles(player.x, player.y, ["#ffffff", currentTrain.trim], 8, 120);
    } else if (player.wingFuel > 0) {
      player.vy = Math.min(player.vy, -320);
      sound.playFlyPuff();
    }
  }

  // Voo com asas de cupcake!
  if (holdFly && !player.onGround && player.wingFuel > 0) {
    const lift = player.y < CLOUD_LINE_Y ? 1050 : 1220;
    player.vy -= lift * dt;
    player.vy = Math.max(player.vy, -360);
    player.wingFuel = Math.max(0, player.wingFuel - currentDiff.fuelDrain * dt);

    if (flyPuffCooldown <= 0) {
      flyPuffCooldown = 0.06;
      spawnParticles(player.x - 28, player.y - 16, currentTrain.trail, 2, 70, "star");
    }
  }

  // Gravidade + mergulho opcional
  const grav = holdDive ? 1750 : (holdFly && player.vy > 0 && player.wingFuel > 0 ? 480 : 1120);
  player.vy += grav * dt;
  player.vy = Math.min(player.vy, 560);

  const prevY = player.y;
  player.y += player.vy * dt;

  // Teto suave acima das nuvens
  if (player.y < 52) {
    player.y = 52;
    if (player.vy < 0) player.vy = 0;
  }

  // Pousar nas nuvens fofinhas (one-way platforms)
  player.onGround = false;
  if (!holdDive && player.vy >= 0) {
    for (const c of entities.clouds) {
      if (player.x > c.x - 16 && player.x < c.x + c.w + 16) {
        if (prevY <= c.y + 8 && player.y >= c.y) {
          player.y = c.y;
          player.vy = 0;
          player.onGround = true;
          break;
        }
      }
    }
  }

  // Pousar nos carris
  if (player.y >= GROUND_Y) {
    player.y = GROUND_Y;
    player.vy = 0;
    player.onGround = true;
  }

  // Rasto arco-íris quando em Turbo
  if (player.rainbowTimer > 0 && Math.random() < 0.65) {
    spawnParticles(player.x - 32, player.y - 20, ["#ff595e", "#ffca3a", "#8ac926", "#1982c4", "#6a4c93"], 2, 60, "star");
  }

  // Tempo acima das nuvens
  if (player.y < CLOUD_LINE_Y) {
    player.aboveCloudsTime += dt;
  }

  // Colisão com Cupcakes
  for (const cp of entities.cupcakes) {
    if (cp.collected) continue;
    const dx = player.x - cp.x;
    const dy = (player.y - 22) - cp.y;
    if (dx * dx + dy * dy < (cp.r + 28) * (cp.r + 28)) {
      cp.collected = true;
      player.cupcakes += 1;
      player.wingFuel = Math.min(100, player.wingFuel + (cp.golden ? 100 : 48));
      // Impulso mágico para cima para voar acima das nuvens!
      player.vy = Math.min(player.vy, -370);
      player.onGround = false;
      sound.playCupcake();
      spawnParticles(cp.x, cp.y, ["#ff6fb5", "#ffd166", "#72efdd", "#ffffff"], 14, 180, "star");
      addFloatText(
        cp.x,
        cp.y - 20,
        cp.golden ? "Cupcake Dourado! 🧁✨" : "Voa às Nuvens! 🧁🪽",
        "#fff3b0"
      );
    }
  }

  // Colisão com Estrelas (com pequeno íman no modo Arco-Íris!)
  for (const st of entities.stars) {
    if (st.collected) continue;
    const dx = player.x - st.x;
    const dy = (player.y - 22) - st.y;
    const distSq = dx * dx + dy * dy;
    if (player.rainbowTimer > 0 && distSq < 150 * 150) {
      st.x += dx * 6 * dt;
      st.y += dy * 6 * dt;
    }
    if (distSq < (st.r + 26) * (st.r + 26)) {
      st.collected = true;
      player.stars += 1;
      sound.playStar();
      spawnParticles(st.x, st.y, ["#ffd43b", "#ffffff"], 6, 110, "star");
    }
  }

  // Colisão com Arcos-Íris Turbo
  for (const rb of entities.rainbows) {
    if (rb.collected) continue;
    const dx = player.x - rb.x;
    const dy = (player.y - 22) - rb.y;
    if (dx * dx + dy * dy < (rb.r + 28) * (rb.r + 28)) {
      rb.collected = true;
      player.rainbowTimer = 3.8;
      player.wingFuel = 100;
      sound.playRainbow();
      spawnParticles(rb.x, rb.y, ["#ff595e", "#ffca3a", "#8ac926", "#1982c4", "#c77dff"], 20, 220, "star");
      addFloatText(rb.x, rb.y - 24, "TURBO ARCO-ÍRIS! 🌈", "#ffffff");
    }
  }

  // Passagens de Nível
  for (const cr of entities.crossings) {
    if (!cr.cleared && !cr.hit && player.x > cr.x + cr.width * 0.6) {
      cr.cleared = true;
      player.crossingsCleared += 1;
      player.stars += 2;
      sound.playCrossingClear();
      spawnParticles(cr.x, GROUND_Y - 50, ["#ffd43b", "#72efdd", "#ff6fb5"], 12, 160, "star");
      addFloatText(cr.x, GROUND_Y - 88, "Passagem Saltada! +2 ⭐", "#ffe066");
    }

    if (!cr.hit && player.invulnTimer <= 0 && player.rainbowTimer <= 0) {
      // Hitbox generosa para a criança
      const trainLeft = player.x - 24;
      const trainRight = player.x + 24;
      const trainBottom = player.y - 2;
      const crLeft = cr.x - cr.width * 0.35;
      const crRight = cr.x + cr.width * 0.35;
      const crTop = GROUND_Y - cr.height * 0.82;

      if (trainRight > crLeft && trainLeft < crRight && trainBottom > crTop) {
        cr.hit = true;
        player.hearts -= 1;
        player.invulnTimer = 1.6;
        player.vy = -340;
        player.onGround = false;
        sound.playBonk();
        spawnParticles(cr.x, GROUND_Y - 30, ["#ff8787", "#ffffff"], 10, 140);
        addFloatText(cr.x, GROUND_Y - 75, "Ops! Salta a barreira! 🚧", "#ffe3e3");

        if (player.hearts <= 0) {
          finishGame(false);
          return;
        }
      }
    }
  }

  // Partículas e textos flutuantes
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 180 * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = floatTexts.length - 1; i >= 0; i--) {
    const ft = floatTexts[i];
    ft.y -= 42 * dt;
    ft.life -= dt;
    if (ft.life <= 0) floatTexts.splice(i, 1);
  }

  updateHud();

  // Vitória ao chegar à Estação Mágica!
  if (player.x >= currentWorld.length) {
    finishGame(true);
  }
}

// Render helpers
function drawSky(camX) {
  const highFactor = Math.max(0, Math.min(1, (CLOUD_LINE_Y + 40 - player.y) / 140));
  const grad = ctx.createLinearGradient(0, 0, 0, VH);
  grad.addColorStop(0, highFactor > 0.45 ? currentWorld.highSkyTop : currentWorld.skyTop);
  grad.addColorStop(1, highFactor > 0.45 ? currentWorld.highSkyBottom : currentWorld.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, VH);

  // Estrelinhas cintilantes no céu alto
  const t = performance.now() * 0.002;
  ctx.save();
  for (const bs of bgStars) {
    const alpha = (0.25 + 0.55 * highFactor) * (0.5 + 0.5 * Math.sin(t + bs.twinkle));
    ctx.fillStyle = `rgba(255, 255, 240, ${alpha.toFixed(2)})`;
    const sx = ((bs.x - camX * 0.08) % (viewW + 40) + viewW + 40) % (viewW + 40) - 20;
    ctx.beginPath();
    ctx.arc(sx, bs.y, bs.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Arco-íris gigante decorativo ao fundo
  const rx = ((700 - camX * 0.12) % (viewW + 500) + viewW + 500) % (viewW + 500) - 180;
  const rColors = ["rgba(255,95,162,0.22)", "rgba(255,209,102,0.22)", "rgba(114,239,221,0.22)", "rgba(155,109,255,0.22)"];
  rColors.forEach((col, idx) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(rx, GROUND_Y + 20, 250 - idx * 14, Math.PI, 0);
    ctx.stroke();
  });

  // Linha mágica das nuvens (separa o céu normal de "Por cima das nuvens!")
  ctx.save();
  for (let i = -1; i < 6; i++) {
    const cx = i * 240 - ((camX * 0.25) % 240);
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.arc(cx + 40, CLOUD_LINE_Y + 12, 34, 0, Math.PI * 2);
    ctx.arc(cx + 85, CLOUD_LINE_Y + 4, 42, 0, Math.PI * 2);
    ctx.arc(cx + 135, CLOUD_LINE_Y + 12, 32, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGround(camX) {
  // Colinas distantes
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  for (let i = -1; i < 5; i++) {
    const hx = i * 320 - ((camX * 0.35) % 320);
    ctx.beginPath();
    ctx.arc(hx + 160, GROUND_Y + 15, 165, Math.PI, 0);
    ctx.fill();
  }

  // Relva / chão
  ctx.fillStyle = currentWorld.groundColor;
  ctx.fillRect(0, GROUND_Y, viewW, VH - GROUND_Y);
  ctx.fillStyle = currentWorld.groundDark;
  ctx.fillRect(0, GROUND_Y + 22, viewW, VH - GROUND_Y - 22);

  // Dormentes e carril do comboio
  ctx.fillStyle = "#8d5b4c";
  const tieStep = 28;
  const offset = camX % tieStep;
  for (let x = -offset; x < viewW + tieStep; x += tieStep) {
    ctx.fillRect(x, GROUND_Y + 3, 12, 9);
  }
  ctx.fillStyle = "#cfd8dc";
  ctx.fillRect(0, GROUND_Y - 2, viewW, 5);
}

function drawCloudPlatform(c, camX) {
  const sx = c.x - camX;
  if (sx + c.w < -40 || sx > viewW + 40) return;
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(155, 109, 255, 0.25)";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.roundRect(sx, c.y, c.w, 22, 12);
  ctx.arc(sx + 28, c.y + 4, 18, 0, Math.PI * 2);
  ctx.arc(sx + c.w * 0.5, c.y - 2, 24, 0, Math.PI * 2);
  ctx.arc(sx + c.w - 28, c.y + 4, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrossing(cr, camX) {
  const sx = cr.x - camX;
  if (sx < -90 || sx > viewW + 90) return;

  const t = performance.now() * 0.008;
  const blink = Math.sin(t) > 0;
  const approaching = sx - player.x < 280 && sx > player.x - 30;

  ctx.save();
  // Poste da passagem de nível
  ctx.fillStyle = "#495057";
  ctx.fillRect(sx - 5, GROUND_Y - cr.height, 10, cr.height);

  // Luzes avisadoras
  ctx.fillStyle = "#212529";
  ctx.beginPath();
  ctx.roundRect(sx - 18, GROUND_Y - cr.height - 16, 36, 16, 6);
  ctx.fill();

  ctx.fillStyle = blink ? "#ff4d6d" : "#7a1c2e";
  ctx.beginPath();
  ctx.arc(sx - 8, GROUND_Y - cr.height - 8, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = !blink ? "#ff4d6d" : "#7a1c2e";
  ctx.beginPath();
  ctx.arc(sx + 8, GROUND_Y - cr.height - 8, 5, 0, Math.PI * 2);
  ctx.fill();

  // Barreira listrada vermelha e branca (sobe se já foi saltada!)
  ctx.save();
  ctx.translate(sx, GROUND_Y - cr.height * 0.65);
  ctx.rotate(cr.cleared ? -1.1 : 0);
  const barW = cr.width * 1.1;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-barW / 2, -6, barW, 12);
  ctx.fillStyle = "#ff4d6d";
  for (let i = -barW / 2; i < barW / 2; i += 14) {
    ctx.fillRect(i, -6, 7, 12);
  }
  ctx.restore();

  if (approaching && !cr.cleared && !cr.hit) {
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#c22575";
    ctx.fillText("⬆️ SALTA!", sx, GROUND_Y - cr.height - 26);
  }
  ctx.restore();
}

function drawCupcake(cp, camX) {
  if (cp.collected) return;
  const sx = cp.x - camX;
  if (sx < -40 || sx > viewW + 40) return;

  const bob = Math.sin(performance.now() * 0.004 + cp.bobOffset) * 6;
  const sy = cp.y + bob;

  ctx.save();
  ctx.translate(sx, sy);

  // Halo brilhante
  ctx.fillStyle = cp.golden ? "rgba(255, 212, 59, 0.35)" : "rgba(255, 111, 181, 0.25)";
  ctx.beginPath();
  ctx.arc(0, 0, cp.r + 7, 0, Math.PI * 2);
  ctx.fill();

  // Base do cupcake
  ctx.fillStyle = cp.golden ? "#ffd43b" : "#f783ac";
  ctx.beginPath();
  ctx.moveTo(-12, 2);
  ctx.lineTo(12, 2);
  ctx.lineTo(9, 16);
  ctx.lineTo(-9, 16);
  ctx.closePath();
  ctx.fill();

  // Cobertura fofa
  ctx.fillStyle = cp.golden ? "#fff3bf" : "#ffc9de";
  ctx.beginPath();
  ctx.arc(-6, 0, 8, 0, Math.PI * 2);
  ctx.arc(6, 0, 8, 0, Math.PI * 2);
  ctx.arc(0, -6, 9, 0, Math.PI * 2);
  ctx.fill();

  // Cereja / estrela no topo
  ctx.fillStyle = cp.golden ? "#ff922b" : "#ff4d6d";
  ctx.beginPath();
  ctx.arc(0, -14, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStar(st, camX) {
  if (st.collected) return;
  const sx = st.x - camX;
  if (sx < -30 || sx > viewW + 30) return;
  const bob = Math.sin(performance.now() * 0.005 + st.bobOffset) * 4;
  const sy = st.y + bob;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = "#ffd43b";
  ctx.strokeStyle = "#fff9db";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a1 = (i * 2 * Math.PI) / 5 - Math.PI / 2;
    const a2 = a1 + Math.PI / 5;
    ctx.lineTo(Math.cos(a1) * st.r, Math.sin(a1) * st.r);
    ctx.lineTo(Math.cos(a2) * (st.r * 0.48), Math.sin(a2) * (st.r * 0.48));
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawRainbowRing(rb, camX) {
  if (rb.collected) return;
  const sx = rb.x - camX;
  if (sx < -60 || sx > viewW + 60) return;
  const cols = ["#ff595e", "#ffca3a", "#8ac926", "#1982c4", "#c77dff"];
  ctx.save();
  cols.forEach((c, idx) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, rb.y, rb.r - idx * 4, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();
}

function drawButterfly(bf, camX) {
  const sx = bf.x - camX;
  if (sx < -40 || sx > viewW + 40) return;
  const t = performance.now() * 0.008 + bf.phase;
  const sy = bf.y + Math.sin(t * 0.6) * 14;
  const flap = Math.abs(Math.sin(t * 2)) * 8 + 3;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = bf.color;
  ctx.beginPath();
  ctx.ellipse(-5, -2, flap, 6, -0.4, 0, Math.PI * 2);
  ctx.ellipse(5, -2, flap, 6, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3c2652";
  ctx.fillRect(-1.5, -5, 3, 10);
  ctx.restore();
}

function drawTrain(camX) {
  if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 12) % 2 === 0) {
    return;
  }
  const sx = player.x - camX;
  const sy = player.y;

  ctx.save();
  ctx.translate(sx, sy);
  // Ligeira inclinação conforme sobe/desce
  const tilt = Math.max(-0.22, Math.min(0.22, player.vy * 0.00045));
  ctx.rotate(tilt);

  // Asas mágicas quando tem energia de Cupcake!
  if (player.wingFuel > 2 || !player.onGround) {
    const flap = Math.sin(performance.now() * 0.022) * 0.35;
    ctx.save();
    ctx.translate(-8, -28);
    ctx.rotate(flap);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = currentTrain.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(-10, -8, 18, 9, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Vagãozinho dos doces atrás
  ctx.fillStyle = currentTrain.trim;
  ctx.beginPath();
  ctx.roundRect(-72, -32, 34, 22, 7);
  ctx.fill();
  ctx.fillStyle = "#ff6fb5";
  ctx.beginPath();
  ctx.arc(-55, -34, 8, Math.PI, 0);
  ctx.fill();

  // Corpo principal da locomotiva
  ctx.fillStyle = currentTrain.body;
  ctx.beginPath();
  ctx.roundRect(-32, -40, 64, 30, 10);
  ctx.fill();

  // Cabine
  ctx.fillStyle = currentTrain.roof;
  ctx.beginPath();
  ctx.roundRect(-30, -56, 28, 22, 7);
  ctx.fill();

  // Janela da cabine
  ctx.fillStyle = "#e7f5ff";
  ctx.beginPath();
  ctx.roundRect(-24, -50, 16, 12, 4);
  ctx.fill();

  // Chaminé
  ctx.fillStyle = currentTrain.roof;
  ctx.fillRect(10, -54, 12, 16);
  ctx.fillStyle = currentTrain.trim;
  ctx.beginPath();
  ctx.roundRect(7, -58, 18, 6, 3);
  ctx.fill();

  // Chifre de unicórnio se for o Expresso Unicórnio!
  if (currentTrain.id === "unicornio") {
    ctx.fillStyle = "#ffd43b";
    ctx.beginPath();
    ctx.moveTo(26, -38);
    ctx.lineTo(42, -52);
    ctx.lineTo(31, -32);
    ctx.closePath();
    ctx.fill();
  }

  // Farol + olhinhos sorridentes na frente
  ctx.fillStyle = "#fff3bf";
  ctx.beginPath();
  ctx.arc(32, -26, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3c2652";
  ctx.beginPath();
  ctx.arc(18, -28, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Rodas giratórias
  const wheelXs = [-62, -46, -20, 4, 22];
  wheelXs.forEach((wx) => {
    ctx.save();
    ctx.translate(wx, -8);
    ctx.rotate(player.wheelAngle);
    ctx.fillStyle = "#3c2652";
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = currentTrain.trim;
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  ctx.restore();
}

function drawFinishStation(camX) {
  const sx = currentWorld.length - camX;
  if (sx < -120 || sx > viewW + 120) return;
  ctx.save();
  ctx.fillStyle = "#fff0f6";
  ctx.strokeStyle = "#ff5fa2";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(sx - 40, GROUND_Y - 120, 100, 120, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#c22575";
  ctx.beginPath();
  ctx.moveTo(sx - 50, GROUND_Y - 120);
  ctx.lineTo(sx + 10, GROUND_Y - 165);
  ctx.lineTo(sx + 70, GROUND_Y - 120);
  ctx.closePath();
  ctx.fill();

  ctx.font = "bold 26px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("🏰", sx + 10, GROUND_Y - 68);
  ctx.font = "bold 14px sans-serif";
  ctx.fillStyle = "#5b21b6";
  ctx.fillText("CHEGADA!", sx + 10, GROUND_Y - 35);
  ctx.restore();
}

function render() {
  const dpr = canvas.width / window.innerWidth;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);

  const camX = Math.max(0, player.x - viewW * 0.25);
  drawSky(camX);
  drawGround(camX);

  if (entities) {
    entities.clouds.forEach((c) => drawCloudPlatform(c, camX));
    entities.butterflies.forEach((b) => drawButterfly(b, camX));
    entities.crossings.forEach((cr) => drawCrossing(cr, camX));
    entities.rainbows.forEach((rb) => drawRainbowRing(rb, camX));
    entities.stars.forEach((st) => drawStar(st, camX));
    entities.cupcakes.forEach((cp) => drawCupcake(cp, camX));
    drawFinishStation(camX);
  }

  drawTrain(camX);

  // Partículas
  particles.forEach((p) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - camX, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Textos flutuantes
  floatTexts.forEach((ft) => {
    ctx.save();
    ctx.globalAlpha = Math.min(1, ft.life);
    ctx.font = "900 17px sans-serif";
    ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(60, 38, 82, 0.7)";
    ctx.lineWidth = 4;
    ctx.strokeText(ft.text, ft.x - camX, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x - camX, ft.y);
    ctx.restore();
  });
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

renderMenu();
requestAnimationFrame(loop);
