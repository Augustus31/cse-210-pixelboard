import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { setGridSize, setCell, getCell, subscribe, EMPTY_CELL } from '../src/canvas/main.js';
import { setColor } from '../src/color/main.js';
import {
  setTool, setStrokeSize, setStrokeShape, setBlend, toolDown, toolMove, toolUp,
} from '../src/canvas/tools/main.js';
import { beginStep, endStep, undo, clearHistory } from '../src/canvas/history.js';
import { strokeCells } from '../src/canvas/stroke.js';

// Shared module state: each test starts from an empty 6 x 5 grid and a red size 1 line.
const RED = '#ff0000ff';
const BLUE = '#0000ffff';
const HALF_RED = '#ff000080';
const WIDTH = 6;
const HEIGHT = 5;

function start() {

  // Stop the line of the test before, so each test starts a new line
  toolUp();
  setGridSize(WIDTH, HEIGHT);
  clearHistory();
  setColor(RED);
  setStrokeSize(1);
  setStrokeShape('square');
  setBlend(true);
  setTool('line');
}

/** The 'row,column' text of each cell that has a given color, sorted. */
function cellsWithColor(cellColor) {
  const cells = [];
  for (let row = 0; row < HEIGHT; row++) {
    for (let column = 0; column < WIDTH; column++) {
      if (getCell(row, column) === cellColor) cells.push(`${row},${column}`);
    }
  }
  return cells.sort();
}

/** Acts like the user: press on `from`, drag over `path`, release on the last cell. */
function drawLine(from, path) {
  toolDown(from);
  let last = from;
  for (const cell of path) {
    toolMove(last, cell);
    last = cell;
  }
  toolUp();
}

describe('line', () => {
  test('a press and release on one cell paints that cell', () => {
    start();
    drawLine({ row: 2, column: 3 }, []);
    assert.deepEqual(cellsWithColor(RED), ['2,3']);
  });

  test('a drag paints a straight line from the start cell to the end cell', () => {
    start();
    drawLine({ row: 0, column: 0 }, [{ row: 0, column: 4 }]);
    assert.deepEqual(cellsWithColor(RED), ['0,0', '0,1', '0,2', '0,3', '0,4']);
  });

  test('only the newest line stays, not the lines of the moves before', () => {
    start();
    drawLine({ row: 0, column: 0 }, [
      { row: 4, column: 0 },
      { row: 4, column: 5 },
      { row: 0, column: 3 },
    ]);
    assert.deepEqual(cellsWithColor(RED), ['0,0', '0,1', '0,2', '0,3']);
  });

  test('the line always starts at the press cell, not at the cell of the move before', () => {
    start();
    drawLine({ row: 2, column: 0 }, [{ row: 2, column: 2 }, { row: 2, column: 5 }]);
    assert.deepEqual(cellsWithColor(RED), ['2,0', '2,1', '2,2', '2,3', '2,4', '2,5']);
  });

  test('a diagonal line paints one cell in each row', () => {
    start();
    drawLine({ row: 0, column: 0 }, [{ row: 3, column: 3 }]);
    assert.deepEqual(cellsWithColor(RED), ['0,0', '1,1', '2,2', '3,3']);
  });

  test('the line keeps the cells that it does not touch', () => {
    start();
    setCell(4, 5, BLUE);
    drawLine({ row: 0, column: 0 }, [{ row: 0, column: 2 }]);
    assert.equal(getCell(4, 5), BLUE);
  });

  test('the preview does not remove colors under an old preview line', () => {
    start();
    setCell(1, 1, BLUE);
    drawLine({ row: 1, column: 0 }, [{ row: 1, column: 3 }, { row: 3, column: 0 }]);
    assert.equal(getCell(1, 1), BLUE);
  });

  test('the line uses the stroke size, with the same cells as strokeCells', () => {
    start();
    setStrokeSize(2);
    drawLine({ row: 1, column: 1 }, [{ row: 1, column: 3 }]);
    const expected = [];
    for (const cell of strokeCells(1, 1, 1, 3, 2, 'square')) {
      expected.push(`${cell.row},${cell.column}`);
    }
    assert.deepEqual(cellsWithColor(RED), expected.sort());
    assert.equal(cellsWithColor(RED).length > 3, true);
  });

  test('the line uses the stroke shape', () => {
    start();
    setStrokeSize(3);
    setStrokeShape('round');
    drawLine({ row: 2, column: 2 }, []);
    assert.equal(getCell(1, 1), EMPTY_CELL);
    assert.equal(getCell(1, 2), RED);
  });

  test('with blend on, a color with alpha blends with the colors before the line', () => {
    start();
    setColor(HALF_RED);
    setCell(0, 1, BLUE);
    drawLine({ row: 0, column: 0 }, [{ row: 0, column: 2 }, { row: 0, column: 3 }]);
    assert.equal(getCell(0, 0), HALF_RED);
    assert.notEqual(getCell(0, 1), HALF_RED);
    assert.notEqual(getCell(0, 1), BLUE);
    assert.equal(getCell(0, 2), HALF_RED);
  });

  test('with blend off, a color with alpha replaces the cell color', () => {
    start();
    setBlend(false);
    setColor(HALF_RED);
    setCell(0, 1, BLUE);
    drawLine({ row: 0, column: 0 }, [{ row: 0, column: 2 }]);
    assert.equal(getCell(0, 1), HALF_RED);
  });

  test('cells outside the grid are not painted', () => {
    start();
    setStrokeSize(3);
    drawLine({ row: 0, column: 0 }, [{ row: 0, column: 1 }]);
    assert.equal(getCell(0, 0), RED);
  });

  test('each move changes the grid one time only', () => {
    start();
    let callCount = 0;
    const unsubscribe = subscribe(() => { callCount = callCount + 1; });
    toolDown({ row: 0, column: 0 });
    toolMove({ row: 0, column: 0 }, { row: 3, column: 4 });
    toolUp();
    unsubscribe();
    assert.equal(callCount, 2);
  });

  test('one undo removes the full line, and no preview line stays', () => {
    start();
    beginStep();
    drawLine({ row: 0, column: 0 }, [{ row: 4, column: 0 }, { row: 0, column: 5 }]);
    endStep();
    undo();
    assert.deepEqual(cellsWithColor(RED), []);
  });

  test('a move after a change of the grid size starts a new line', () => {
    start();
    toolDown({ row: 0, column: 0 });
    setGridSize(4, 4);
    toolMove({ row: 1, column: 0 }, { row: 1, column: 2 });
    toolUp();
    assert.equal(getCell(1, 0), RED);
    assert.equal(getCell(1, 2), RED);
    assert.equal(getCell(0, 0), EMPTY_CELL);
  });
});
