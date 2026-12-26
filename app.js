const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const listEl = document.getElementById("list");
const readout = document.getElementById("readout");
const speedSlider = document.getElementById("speed");
const speedVal = document.getElementById("speedVal");

let gears = [
  { teeth: 24 },
  { teeth: 12 },
  { teeth: 36 }
];
let angle = 0;
let lastTime = 0;
let speedRpm = 12;

function load() {
  try {
    const raw = localStorage.getItem("lantern-gears");
    if (raw) {
      const data = JSON.parse(raw);
      if (Array.isArray(data.gears) && data.gears.length >= 2) {
        gears = data.gears.map(g => ({ teeth: clamp(g.teeth || 24, 8, 48) }));
      }
      if (typeof data.speed === "number") speedRpm = data.speed;
    }
  } catch (e) {}
  speedSlider.value = speedRpm;
  speedVal.textContent = speedRpm;
  renderList();
}

function save() {
  localStorage.setItem("lantern-gears", JSON.stringify({
    gears: gears,
    speed: speedRpm
  }));
  flash("Saved");
}

function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

function renderList() {
  listEl.innerHTML = "";
  gears.forEach((g, i) => {
    const item = document.createElement("div");
    item.className = "gear-item";
    item.innerHTML = `
      <span>${i === 0 ? "Driver" : "Gear " + (i + 1)}</span>
      <span></span>
      <label>teeth <input type="number" min="8" max="48" value="${g.teeth}" data-i="${i}" /></label>
    `;
    listEl.appendChild(item);
  });
  listEl.querySelectorAll("input").forEach(inp => {
    inp.addEventListener("change", () => {
      const i = +inp.dataset.i;
      gears[i].teeth = clamp(+inp.value || 24, 8, 48);
      inp.value = gears[i].teeth;
      updateReadout();
    });
  });
  updateReadout();
}

function updateReadout() {
  let ratio = 1;
  for (let i = 1; i < gears.length; i++) {
    ratio *= gears[i - 1].teeth / gears[i].teeth;
  }
  const outRpm = speedRpm * ratio;
  const dir = (gears.length % 2 === 1) ? "same" : "opposite";
  readout.innerHTML = `
    Overall ratio: <strong>${ratio.toFixed(3)}</strong><br>
    Output speed: <strong>${Math.abs(outRpm).toFixed(1)} rpm</strong> (${dir} direction)<br>
    Gears in train: ${gears.length}
  `;
}

function drawGear(x, y, r, teeth, rot, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.strokeStyle = "#44403c";
  ctx.lineWidth = 1.5;

  // body
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // teeth
  const step = (Math.PI * 2) / teeth;
  const toothH = r * 0.28;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-r * 0.08, r * 0.68);
    ctx.lineTo(-r * 0.06, r * 0.68 + toothH);
    ctx.lineTo(r * 0.06, r * 0.68 + toothH);
    ctx.lineTo(r * 0.08, r * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // hub
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = "#292524";
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function frame(t) {
  if (!lastTime) lastTime = t;
  const dt = (t - lastTime) / 1000;
  lastTime = t;

  const omega = (speedRpm * Math.PI * 2) / 60; // rad/s for driver
  angle += omega * dt;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const n = gears.length;
  const spacing = Math.min(140, (canvas.width - 80) / Math.max(n - 1, 1));
  const baseY = canvas.height / 2;
  const baseR = 48;

  // compute radii proportional to teeth (simple visual)
  const radii = gears.map(g => baseR * (g.teeth / 24));

  // positions
  const positions = [];
  let x = 70;
  for (let i = 0; i < n; i++) {
    positions.push({ x, y: baseY, r: radii[i] });
    if (i < n - 1) {
      x += radii[i] + radii[i + 1] + 6;
    }
  }

  // angles: driver angle, then successive opposite scaled
  const angles = [angle];
  for (let i = 1; i < n; i++) {
    const prev = angles[i - 1];
    const ratio = gears[i - 1].teeth / gears[i].teeth;
    angles.push(-prev * ratio);
  }

  const colors = ["#d6d3d1", "#e7e5e4", "#f5f5f4", "#d6d3d1", "#e7e5e4", "#f5f5f4", "#d6d3d1", "#e7e5e4"];

  for (let i = 0; i < n; i++) {
    const p = positions[i];
    drawGear(p.x, p.y, p.r, gears[i].teeth, angles[i], colors[i % colors.length]);
    // label
    ctx.fillStyle = "#44403c";
    ctx.font = "13px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(gears[i].teeth + "t", p.x, p.y + p.r + 18);
  }

  requestAnimationFrame(frame);
}

document.getElementById("add").addEventListener("click", () => {
  if (gears.length >= 8) return;
  gears.push({ teeth: 18 });
  renderList();
});

document.getElementById("remove").addEventListener("click", () => {
  if (gears.length <= 2) return;
  gears.pop();
  renderList();
});

document.getElementById("reset").addEventListener("click", () => {
  gears = [{ teeth: 24 }, { teeth: 12 }];
  renderList();
});

document.getElementById("save").addEventListener("click", save);

speedSlider.addEventListener("input", () => {
  speedRpm = +speedSlider.value;
  speedVal.textContent = speedRpm;
  updateReadout();
});

function flash(msg) {
  const old = readout.innerHTML;
  readout.innerHTML = `<strong>${msg}</strong>`;
  setTimeout(() => updateReadout(), 900);
}

load();
requestAnimationFrame(frame);
