// Pure, testable logic helpers for the 10 new MoveSync Arcade games.

/* ===== 1. XO Arena (Tic-Tac-Toe) ===== */
export const XO_WIN_LINES = Object.freeze([
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
]);

export function checkXoWinner(board) {
  for (const line of XO_WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every(Boolean)) {
    return { winner: "draw", line: null };
  }
  return { winner: null, line: null };
}

export function pickXoBotMove(board, botMark = "O", humanMark = "X") {
  const empty = [];
  for (let i = 0; i < 9; i += 1) {
    if (!board[i]) empty.push(i);
  }
  if (empty.length === 0) return -1;

  // Win if possible
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = botMark;
    if (checkXoWinner(copy).winner === botMark) return idx;
  }
  // Block human win
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = humanMark;
    if (checkXoWinner(copy).winner === humanMark) return idx;
  }
  // Center, corners, edges
  if (!board[4]) return 4;
  const corners = [0, 2, 6, 8].filter((i) => !board[i]);
  if (corners.length) return corners[0];
  return empty[0];
}

/* ===== 2. Connect Four ===== */
export const C4_ROWS = 6;
export const C4_COLS = 7;

export function createConnectFourBoard() {
  return Array.from({ length: C4_ROWS }, () => Array(C4_COLS).fill(null));
}

export function dropConnectFourDisc(board, col, player) {
  if (col < 0 || col >= C4_COLS) return null;
  for (let row = C4_ROWS - 1; row >= 0; row -= 1) {
    if (!board[row][col]) {
      const next = board.map((r) => [...r]);
      next[row][col] = player;
      return { board: next, row, col };
    }
  }
  return null;
}

export function checkConnectFourWinner(board) {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < C4_ROWS; r += 1) {
    for (let c = 0; c < C4_COLS; c += 1) {
      const cell = board[r][c];
      if (!cell) continue;
      for (const [dr, dc] of dirs) {
        const line = [[r, c]];
        for (let k = 1; k < 4; k += 1) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (
            nr < 0 ||
            nr >= C4_ROWS ||
            nc < 0 ||
            nc >= C4_COLS ||
            board[nr][nc] !== cell
          ) {
            break;
          }
          line.push([nr, nc]);
        }
        if (line.length === 4) {
          return { winner: cell, line };
        }
      }
    }
  }
  const full = board[0].every(Boolean);
  return { winner: full ? "draw" : null, line: null };
}

export function pickConnectFourBotColumn(board, botPlayer = 2, humanPlayer = 1) {
  const validCols = [];
  for (let c = 0; c < C4_COLS; c += 1) {
    if (!board[0][c]) validCols.push(c);
  }
  if (!validCols.length) return -1;

  for (const c of validCols) {
    const res = dropConnectFourDisc(board, c, botPlayer);
    if (res && checkConnectFourWinner(res.board).winner === botPlayer) return c;
  }
  for (const c of validCols) {
    const res = dropConnectFourDisc(board, c, humanPlayer);
    if (res && checkConnectFourWinner(res.board).winner === humanPlayer) return c;
  }
  const preference = [3, 2, 4, 1, 5, 0, 6];
  return preference.find((c) => validCols.includes(c)) ?? validCols[0];
}

/* ===== 3. Snakes & Ladders ===== */
export const SAL_LADDERS = Object.freeze({
  4: 25,
  13: 46,
  33: 49,
  42: 63,
  50: 69,
  62: 81,
  74: 92,
});

export const SAL_SNAKES = Object.freeze({
  27: 5,
  40: 3,
  43: 18,
  54: 31,
  66: 45,
  76: 58,
  89: 53,
  99: 41,
});

export function squareToGridCoords(square) {
  const clamped = Math.max(1, Math.min(100, square));
  const zero = clamped - 1;
  const rowFromBottom = Math.floor(zero / 10);
  const colInRow = zero % 10;
  const col = rowFromBottom % 2 === 0 ? colInRow : 9 - colInRow;
  const row = 9 - rowFromBottom;
  return { row, col };
}

export function resolveSnakesLaddersMove(currentPos, roll) {
  const candidate = currentPos + roll;
  if (candidate > 100) {
    return { nextPos: currentPos, landedOn: candidate, event: "overshoot" };
  }
  if (SAL_LADDERS[candidate]) {
    return {
      nextPos: SAL_LADDERS[candidate],
      landedOn: candidate,
      event: "ladder",
    };
  }
  if (SAL_SNAKES[candidate]) {
    return {
      nextPos: SAL_SNAKES[candidate],
      landedOn: candidate,
      event: "snake",
    };
  }
  return {
    nextPos: candidate,
    landedOn: candidate,
    event: candidate === 100 ? "win" : "move",
  };
}

/* ===== 4. Ludo Kingdom ===== */
// Standard 52-cell outer loop on a 15x15 cross board.
export const LUDO_TRACK = Object.freeze([
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
]);

export const LUDO_SAFE_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export const LUDO_HOUSES = Object.freeze([
  {
    id: 0,
    name: "Emerald",
    color: "#3aa17e",
    soft: "#d9f3e9",
    startTrack: 0,
    homeLane: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    yard: [[2, 2], [2, 3], [3, 2], [3, 3]],
  },
  {
    id: 1,
    name: "Amber",
    color: "#d99b26",
    soft: "#fbf0d3",
    startTrack: 13,
    homeLane: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    yard: [[2, 11], [2, 12], [3, 11], [3, 12]],
  },
  {
    id: 2,
    name: "Sky",
    color: "#437fb8",
    soft: "#dcebf8",
    startTrack: 26,
    homeLane: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
    yard: [[11, 11], [11, 12], [12, 11], [12, 12]],
  },
  {
    id: 3,
    name: "Rose",
    color: "#c95b78",
    soft: "#f9e0e7",
    startTrack: 39,
    homeLane: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
    yard: [[11, 2], [11, 3], [12, 2], [12, 3]],
  },
]);

// Token progress: -1 = in yard, 0..50 = outer track steps from house start, 51..55 = home lane, 56 = finished crown
export function createInitialLudoTokens() {
  return [
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
  ];
}

export function getLudoTrackIndex(playerIndex, progress) {
  if (progress < 0 || progress > 50) return -1;
  return (LUDO_HOUSES[playerIndex].startTrack + progress) % 52;
}

export function getLudoTokenCoords(playerIndex, tokenIndex, progress) {
  const house = LUDO_HOUSES[playerIndex];
  if (progress === -1) return house.yard[tokenIndex];
  if (progress <= 50) return LUDO_TRACK[getLudoTrackIndex(playerIndex, progress)];
  if (progress <= 55) return house.homeLane[progress - 51];
  return [7, 7];
}

export function getLudoLegalTokens(tokens, playerIndex, dice) {
  const legal = [];
  for (let i = 0; i < 4; i += 1) {
    const p = tokens[playerIndex][i];
    if (p === -1 && dice === 6) legal.push(i);
    else if (p >= 0 && p + dice <= 56) legal.push(i);
  }
  return legal;
}

export function applyLudoMove(tokens, playerIndex, tokenIndex, dice) {
  const next = tokens.map((arr) => [...arr]);
  const current = next[playerIndex][tokenIndex];
  const updated = current === -1 ? 0 : current + dice;
  next[playerIndex][tokenIndex] = updated;

  let captured = false;
  if (updated >= 0 && updated <= 50) {
    const landedTrack = getLudoTrackIndex(playerIndex, updated);
    if (!LUDO_SAFE_INDICES.has(landedTrack)) {
      for (let other = 0; other < 4; other += 1) {
        if (other === playerIndex) continue;
        for (let t = 0; t < 4; t += 1) {
          const otherPos = next[other][t];
          if (
            otherPos >= 0 &&
            otherPos <= 50 &&
            getLudoTrackIndex(other, otherPos) === landedTrack
          ) {
            next[other][t] = -1;
            captured = true;
          }
        }
      }
    }
  }

  const finishedNow = updated === 56;
  const won = next[playerIndex].every((p) => p === 56);
  return { tokens: next, captured, finishedNow, won, extraTurn: dice === 6 || captured || finishedNow };
}

/* ===== 5. 2048 Challenge ===== */
export function createEmpty2048() {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function slideLineLeft(line) {
  const nums = line.filter((n) => n !== 0);
  const out = [];
  let gained = 0;
  let i = 0;
  while (i < nums.length) {
    if (i + 1 < nums.length && nums[i] === nums[i + 1]) {
      const merged = nums[i] * 2;
      out.push(merged);
      gained += merged;
      i += 2;
    } else {
      out.push(nums[i]);
      i += 1;
    }
  }
  while (out.length < 4) out.push(0);
  const moved = out.some((val, idx) => val !== line[idx]);
  return { line: out, gained, moved };
}

export function move2048Board(board, dir) {
  const next = board.map((r) => [...r]);
  let moved = false;
  let gained = 0;

  if (dir === "left" || dir === "right") {
    for (let r = 0; r < 4; r += 1) {
      const row = dir === "right" ? [...next[r]].reverse() : [...next[r]];
      const res = slideLineLeft(row);
      const finalRow = dir === "right" ? res.line.reverse() : res.line;
      next[r] = finalRow;
      if (res.moved) moved = true;
      gained += res.gained;
    }
  } else {
    for (let c = 0; c < 4; c += 1) {
      const col = [next[0][c], next[1][c], next[2][c], next[3][c]];
      const oriented = dir === "down" ? col.reverse() : col;
      const res = slideLineLeft(oriented);
      const finalCol = dir === "down" ? res.line.reverse() : res.line;
      for (let r = 0; r < 4; r += 1) next[r][c] = finalCol[r];
      if (res.moved) moved = true;
      gained += res.gained;
    }
  }

  return { board: next, moved, gained };
}

export function spawn2048Tile(board, random = Math.random) {
  const empties = [];
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      if (board[r][c] === 0) empties.push([r, c]);
    }
  }
  if (!empties.length) return board;
  const [r, c] = empties[Math.floor(random() * empties.length)];
  const next = board.map((row) => [...row]);
  next[r][c] = random() < 0.9 ? 2 : 4;
  return next;
}

export function has2048Won(board) {
  return board.some((row) => row.some((v) => v >= 2048));
}

export function can2048Move(board) {
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      if (board[r][c] === 0) return true;
      if (c < 3 && board[r][c] === board[r][c + 1]) return true;
      if (r < 3 && board[r][c] === board[r + 1][c]) return true;
    }
  }
  return false;
}

/* ===== 6. Snake Rush ===== */
export const SNAKE_GRID = 18;

export function stepSnake(snake, dir, food, gridSize = SNAKE_GRID) {
  const head = snake[0];
  const nextHead = { x: head.x + dir.x, y: head.y + dir.y };
  if (
    nextHead.x < 0 ||
    nextHead.x >= gridSize ||
    nextHead.y < 0 ||
    nextHead.y >= gridSize
  ) {
    return { status: "collision", snake, ate: false };
  }

  const ate = food && nextHead.x === food.x && nextHead.y === food.y;
  const bodyToCheck = ate ? snake : snake.slice(0, -1);
  if (bodyToCheck.some((seg) => seg.x === nextHead.x && seg.y === nextHead.y)) {
    return { status: "collision", snake, ate: false };
  }

  const nextSnake = [nextHead, ...snake];
  if (!ate) nextSnake.pop();
  return { status: "ok", snake: nextSnake, ate };
}

/* ===== 7. Memory Quest ===== */
export function buildMemoryDeck(pairCount = 8, random = Math.random) {
  const symbols = [
    "sun", "leaf", "star", "moon", "gem", "wave", "bell", "bolt", "crown", "kite",
  ].slice(0, pairCount);
  const deck = [];
  symbols.forEach((symbol, idx) => {
    deck.push({ id: `${symbol}-a`, symbol, pairId: idx, flipped: false, matched: false });
    deck.push({ id: `${symbol}-b`, symbol, pairId: idx, flipped: false, matched: false });
  });
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/* ===== 8. Brick Breaker ===== */
export function buildBrickLayout(level = 1) {
  const cols = 8;
  const rows = Math.min(6, 3 + level);
  const bricks = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const hp = level >= 2 && r === 0 ? 2 : 1;
      bricks.push({ row: r, col: c, hp, maxHp: hp, alive: true });
    }
  }
  return bricks;
}
