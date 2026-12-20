import test from "node:test";
import assert from "node:assert/strict";
import {
  applyLudoMove,
  buildBrickLayout,
  buildMemoryDeck,
  can2048Move,
  checkConnectFourWinner,
  checkXoWinner,
  createConnectFourBoard,
  createInitialLudoTokens,
  dropConnectFourDisc,
  getLudoLegalTokens,
  has2048Won,
  move2048Board,
  pickXoBotMove,
  resolveSnakesLaddersMove,
  squareToGridCoords,
  stepSnake,
} from "./arcadeLogic.mjs";

test("XO Arena detects row wins, draws, and smart bot blocks", () => {
  assert.equal(checkXoWinner(["X", "X", "X", null, "O", null, "O", null, null]).winner, "X");
  assert.equal(checkXoWinner(["X", "O", "X", "X", "O", "O", "O", "X", "X"]).winner, "draw");
  assert.equal(pickXoBotMove(["X", "X", null, null, "O", null, null, null, null], "O", "X"), 2);
});

test("Connect Four drops discs with gravity and detects diagonal wins", () => {
  let board = createConnectFourBoard();
  for (let i = 0; i < 4; i += 1) {
    board = dropConnectFourDisc(board, i, 1).board;
  }
  assert.equal(checkConnectFourWinner(board).winner, 1);

  let diag = createConnectFourBoard();
  diag = dropConnectFourDisc(diag, 0, 1).board;
  diag = dropConnectFourDisc(diag, 1, 2).board;
  diag = dropConnectFourDisc(diag, 1, 1).board;
  diag = dropConnectFourDisc(diag, 2, 2).board;
  diag = dropConnectFourDisc(diag, 2, 2).board;
  diag = dropConnectFourDisc(diag, 2, 1).board;
  diag = dropConnectFourDisc(diag, 3, 2).board;
  diag = dropConnectFourDisc(diag, 3, 2).board;
  diag = dropConnectFourDisc(diag, 3, 2).board;
  diag = dropConnectFourDisc(diag, 3, 1).board;
  assert.equal(checkConnectFourWinner(diag).winner, 1);
});

test("Snakes & Ladders resolves ladders, snakes, overshoots, and serpentine grid", () => {
  assert.deepEqual(squareToGridCoords(1), { row: 9, col: 0 });
  assert.deepEqual(squareToGridCoords(11), { row: 8, col: 9 });
  assert.deepEqual(resolveSnakesLaddersMove(1, 3), { nextPos: 25, landedOn: 4, event: "ladder" });
  assert.deepEqual(resolveSnakesLaddersMove(25, 2), { nextPos: 5, landedOn: 27, event: "snake" });
  assert.deepEqual(resolveSnakesLaddersMove(98, 5), { nextPos: 98, landedOn: 103, event: "overshoot" });
  assert.equal(resolveSnakesLaddersMove(97, 3).event, "win");
});

test("Ludo Kingdom enforces 6-to-enter and capture mechanics", () => {
  const tokens = createInitialLudoTokens();
  assert.deepEqual(getLudoLegalTokens(tokens, 0, 4), []);
  assert.deepEqual(getLudoLegalTokens(tokens, 0, 6), [0, 1, 2, 3]);

  // Move player 0 onto track index 1 (unsafe) and capture with player 1
  let state = applyLudoMove(tokens, 0, 0, 6).tokens; // progress 0 -> track 0
  state = applyLudoMove(state, 0, 0, 1).tokens; // progress 1 -> track 1
  state = applyLudoMove(state, 1, 0, 6).tokens; // progress 0 -> track 13
  state[1][0] = 39; // track (13 + 39) % 52 = 0 (safe)
  state[1][1] = 38; // track 51
  const res = applyLudoMove(state, 1, 1, 2); // lands on track 1 -> captures player 0 token 0!
  assert.equal(res.captured, true);
  assert.equal(res.tokens[0][0], -1);
});

test("2048 Challenge merges tiles, detects 2048 win, and detects deadlock", () => {
  const board = [
    [2, 2, 4, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  const res = move2048Board(board, "left");
  assert.deepEqual(res.board[0], [4, 4, 0, 0]);
  assert.equal(res.gained, 4);
  assert.equal(res.moved, true);
  assert.equal(has2048Won([[2048, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]), true);
  assert.equal(
    can2048Move([
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 2],
    ]),
    false,
  );
});

test("Snake Rush, Memory Quest, and Brick Breaker helpers work properly", () => {
  const eat = stepSnake([{ x: 3, y: 3 }, { x: 2, y: 3 }], { x: 1, y: 0 }, { x: 4, y: 3 });
  assert.equal(eat.ate, true);
  assert.equal(eat.snake.length, 3);
  const wall = stepSnake([{ x: 0, y: 0 }], { x: -1, y: 0 }, { x: 5, y: 5 });
  assert.equal(wall.status, "collision");

  const deck = buildMemoryDeck(6);
  assert.equal(deck.length, 12);
  assert.equal(buildBrickLayout(2).length, 40);
});
