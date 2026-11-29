(() => {
  "use strict";

  const SC = 21;
  const OY = 20;
  const DURATION = 10000;
  const TICK = 16;
  const ANIM = 42;
  const LIFT = 34;
  const GAP = 7;
  const SIZES = [9, 10, 11, 12];
  const BG = "#060208";
  const FLASH = [1, 0.78, 0.78];
  const CUSTOM_TEXT = "Love You Ainur <3";
  const CUSTOM_SIZE = 20;
  const CUSTOM_COLOR = [0.98, 0.10, 0.16];
  const PHRASES = [
    "I love you", "Seni seviyorum", "Te amo", "Je t'aime",
    "Ich liebe dich", "Ti amo", "Eu te amo", "Я тебя люблю",
    "사랑해", "愛してる", "我爱你", "मैं तुमसे प्यार करता हूँ",
    "Σ' αγαπώ", "Ik hou van jou", "Jag älskar dig", "Kocham cię",
    "ฉันรักเธอ", "Anh yêu em", "Aku cinta kamu", "Я тебе кохаю",
  ];

  const canvas = document.getElementById("love-canvas");
  const ctx = canvas.getContext("2d");
  const bgColor = [6 / 255, 2 / 255, 8 / 255];
  let seed = 11;
  let placements = [];
  let width = 0;
  let height = 0;
  let scale = 1;
  let startedAt = 0;
  let spawnedCount = 0;
  let title = null;
  let lastShimmerAt = 0;
  let ready = false;

  function random() {
    seed = (seed + 0x6D2B79F5) | 0;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  function choose(values) {
    return values[Math.floor(random() * values.length)];
  }

  function shuffle(values) {
    for (let i = values.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
  }

  function* phraseCycle() {
    while (true) {
      yield* shuffle(PHRASES.slice());
    }
  }

  function heart(angle) {
    const x = 16 * Math.sin(angle) ** 3;
    const y =
      13 * Math.cos(angle) -
      5 * Math.cos(2 * angle) -
      2 * Math.cos(3 * angle) -
      Math.cos(4 * angle);
    return [x * SC, y * SC + OY];
  }

  function mix(a, b, amount) {
    return a.map((value, index) => value + (b[index] - value) * amount);
  }

  function dim(color, amount) {
    return color.map((value) => value * amount);
  }

  function toHex(color) {
    return `#${color
      .map((value) => Math.round(Math.max(0, Math.min(1, value)) * 255)
        .toString(16).padStart(2, "0"))
      .join("")}`;
  }

  function distanceFromCenter(x, y, centerY) {
    return Math.hypot(x / (16 * SC), (y - centerY) / (14.5 * SC));
  }

  const polygon = Array.from({ length: 720 }, (_, i) =>
    heart((2 * Math.PI * i) / 720));
  const edges = polygon.map((point, index) => [
    point,
    polygon[(index + 1) % polygon.length],
  ]);
  const yValues = polygon.map((point) => point[1]);
  const yMax = Math.max(...yValues);
  const yMin = Math.min(...yValues);
  const centerY = (yMax + yMin) / 2;

  function spansAt(y) {
    const intersections = [];
    for (const [[x1, y1], [x2, y2]] of edges) {
      if ((y1 <= y && y < y2) || (y2 <= y && y < y1)) {
        intersections.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
      }
    }
    intersections.sort((a, b) => a - b);
    const spans = [];
    for (let i = 0; i + 1 < intersections.length; i += 2) {
      spans.push([intersections[i], intersections[i + 1]]);
    }
    return spans;
  }

  function intersectSpans(first, second) {
    const result = [];
    for (const [firstLeft, firstRight] of first) {
      for (const [secondLeft, secondRight] of second) {
        const left = Math.max(firstLeft, secondLeft);
        const right = Math.min(firstRight, secondRight);
        if (right - left > 14) result.push([left, right]);
      }
    }
    return result;
  }

  function measurePhrase(text, size) {
    ctx.font = `bold ${size}px Arial, sans-serif`;
    return ctx.measureText(text).width;
  }

  function buildHeartText() {
    const rowHeight = Math.max(...SIZES.map((size) => {
      ctx.font = `bold ${size}px Arial, sans-serif`;
      const metrics = ctx.measureText("Mg");
      return (metrics.actualBoundingBoxAscent || size) +
        (metrics.actualBoundingBoxDescent || size * 0.25);
    })) + 4;
    const halfRow = rowHeight / 2;
    const cycle = phraseCycle();
    const placed = [];

    for (let y = yMax - halfRow; y > yMin + halfRow; y -= rowHeight) {
      const row = intersectSpans(spansAt(y + halfRow), spansAt(y - halfRow));
      for (const [spanLeft, spanRight] of row) {
        const left = spanLeft + 4;
        const right = spanRight - 4;
        let currentX = left + random() * 8;
        const line = [];

        while (true) {
          let fit = null;
          for (let attempt = 0; attempt < 10; attempt += 1) {
            const text = cycle.next().value;
            const size = choose(SIZES);
            const phraseWidth = measurePhrase(text, size);
            if (currentX + phraseWidth <= right) {
              fit = { text, size, width: phraseWidth };
              break;
            }
          }
          if (!fit) break;
          line.push({
            x: currentX + fit.width / 2,
            y,
            text: fit.text,
            size: fit.size,
            width: fit.width,
          });
          currentX += fit.width + GAP;
        }

        if (line.length === 0) continue;
        if (line.length > 1) {
          const extraSpace = right - (line[line.length - 1].x +
            line[line.length - 1].width / 2);
          line.forEach((item, index) => {
            item.x += (extraSpace * index) / (line.length - 1);
          });
        } else {
          line[0].x = (left + right) / 2;
        }

        line.forEach((item, index) => {
          item.edge = index === 0 || index === line.length - 1;
          placed.push(item);
        });
      }
    }

    const wine = [0.58, 0, 0.09];
    const crimson = [0.90, 0.05, 0.14];
    const blood = [0.98, 0.10, 0.16];
    for (const item of placed) {
      item.radius = Math.min(1, distanceFromCenter(item.x, item.y, centerY));
      let color = mix(wine, crimson, 0.25 + 0.75 * item.radius);
      color = mix(color, blood, random() * 0.35 + (item.edge ? 0.3 : 0));
      item.color = color.map((channel) => Math.min(1, channel));
      item.sortKey = -item.radius + random() * 0.08;
    }

    const edgeItems = placed.filter((item) => item.edge);
    const innerItems = placed.filter((item) => !item.edge);
    edgeItems.sort((a, b) => {
      const angleA = (Math.atan2(a.x, a.y - centerY) + Math.PI * 2) %
        (Math.PI * 2);
      const angleB = (Math.atan2(b.x, b.y - centerY) + Math.PI * 2) %
        (Math.PI * 2);
      return angleA - angleB;
    });
    innerItems.sort((a, b) => a.sortKey - b.sortKey);
    return edgeItems.concat(innerItems);
  }

  function resize() {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = Math.min(1, (width - 32) / 672, (height - 96) / 720);
    scale = Math.max(0.35, scale);
    render(performance.now());
  }

  function drawText(item, elapsed, now) {
    const started = item.startedAt;
    const progress = Math.max(0, Math.min(1, (elapsed - started) /
      (ANIM * TICK)));
    const eased = 1 - (1 - progress) ** 3;
    const targetX = width / 2 + item.x * scale;
    const targetY = height / 2 - item.y * scale;
    const offsetX = item.offsetX || 0;
    const x = targetX + offsetX * (1 - eased) * scale;
    const y = targetY - (1 - eased) * LIFT * scale;
    const color = item.color;
    const baseSize = item.size * scale;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold ${baseSize}px Arial, sans-serif`;
    ctx.fillStyle = toHex(mix(bgColor, dim(color, 0.30), eased));
    ctx.fillText(item.text, targetX + 2 * scale, targetY + 3 * scale);

    ctx.font = `bold ${baseSize + scale}px Arial, sans-serif`;
    ctx.fillStyle = toHex(mix(bgColor, dim(color, 0.20), eased ** 2));
    ctx.fillText(item.text, x, y);

    const flash = 0.75 * Math.sin(Math.PI *
      Math.max(0, Math.min(1, (progress - 0.55) / 0.45)));
    let mainColor = mix(mix(bgColor, color, eased ** 1.5), FLASH, flash);
    if (item.shimmerUntil && now < item.shimmerUntil) {
      mainColor = mix(color, FLASH, 0.6);
    }
    ctx.font = `bold ${baseSize}px Arial, sans-serif`;
    ctx.fillStyle = toHex(mainColor);
    ctx.fillText(item.text, x, y);
  }

  function drawTitle(now) {
    if (!title) return;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold ${CUSTOM_SIZE}px Arial, sans-serif`;
    const color = title.shimmerUntil > now
      ? mix(CUSTOM_COLOR, FLASH, 0.6)
      : CUSTOM_COLOR;
    ctx.fillStyle = toHex(color);
    ctx.fillText(title.text, width / 2, title.y);
  }

  function render(now) {
    if (!ctx || !ready) return;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, width, height);

    const elapsed = Math.max(0, now - startedAt);
    for (const item of placements) {
      if (item.startedAt !== undefined && elapsed >= item.startedAt) {
        drawText(item, elapsed, now);
      }
    }
    drawTitle(now);
  }

  function addTitle(now) {
    const heartBottom = -yMin * scale;
    const screenBottom = height / 2;
    title = {
      text: CUSTOM_TEXT,
      y: height / 2 + (heartBottom + screenBottom) / 2,
      shimmerUntil: 0,
    };
    lastShimmerAt = now;
  }

  function animate(now) {
    const elapsed = Math.max(0, now - startedAt);
    const rate = placements.length / (DURATION / TICK);
    const targetCount = elapsed >= DURATION
      ? placements.length
      : Math.floor((elapsed / TICK) * rate);

    while (spawnedCount < targetCount) {
      const item = placements[spawnedCount];
      item.startedAt = ((spawnedCount + 1) / rate) * TICK;
      item.offsetX = random() * 20 - 10;
      spawnedCount += 1;
    }

    if (!title && spawnedCount === placements.length && elapsed >= DURATION) {
      addTitle(now);
    }

    if (title && elapsed >= DURATION + ANIM * TICK &&
        now - lastShimmerAt >= 140) {
      const available = placements.slice(0, spawnedCount);
      available.push(title);
      choose(available).shimmerUntil = now + 260;
      lastShimmerAt = now;
    }

    render(now);
    window.requestAnimationFrame(animate);
  }

  function initialize() {
    if (ready) return;
    placements = buildHeartText();
    ready = true;
    window.setTimeout(() => {
      startedAt = performance.now();
      window.requestAnimationFrame(animate);
    }, 200);
  }

  window.addEventListener("resize", resize);
  resize();
  initialize();
})();
