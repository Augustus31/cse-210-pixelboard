
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
    EMPTY_CELL,
    setGridSize,
    getCell,
    copyGrid,
} from '../src/canvas/main.js';

import {
    setTool,
    setStrokeSize,
    setStrokeShape,
    setBlend,
    toolDown,
    toolMove,
    toolUp,
} from '../src/canvas/tools/main.js';

import { setColor } from '../src/color/main.js';

import {
    beginStep,
    endStep,
    undo,
    redo,
    canUndo,
    canRedo,
    clearHistory,
} from '../src/canvas/history.js';

// Tests for drawing

const RED = '#ff0000ff';
const BLUE = '#0000ffff';
const GREEN = '#00ff00ff';

beforeEach(() => {
    setGridSize(5, 5);
    clearHistory();
    setTool('pencil');
    setStrokeSize(1);
    setStrokeShape('square');
    setBlend(false);
    setColor(RED);
});

function draw(start, end = start) {
    beginStep();
    toolDown(start);
    toolMove(start, end);
    toolUp();
    endStep();
}

test('drawing and erasing can be undone and redone independently', () => {
    const emptyGrid = copyGrid();

    draw(
        { row: 2, column: 0 },
        { row: 2, column: 4 },
    );

    const drawnGrid = copyGrid();

    for (let column = 0; column < 5; column++) {
        assert.equal(getCell(2, column), RED);
    }

    setTool('eraser');
    draw({ row: 2, column: 2 });

    const erasedGrid = copyGrid();

    assert.equal(getCell(2, 2), EMPTY_CELL);
    assert.equal(getCell(2, 1), RED);
    assert.equal(getCell(2, 3), RED);

    undo();
    assert.deepEqual(copyGrid(), drawnGrid);

    undo();
    assert.deepEqual(copyGrid(), emptyGrid);
    assert.equal(canUndo(), false);

    redo();
    assert.deepEqual(copyGrid(), drawnGrid);

    redo();
    assert.deepEqual(copyGrid(), erasedGrid);
    assert.equal(canRedo(), false);
});

test('a color picked by the eyedropper can be used for drawing', () => {
    draw({ row: 0, column: 0 });

    setColor(BLUE);
    draw({ row: 0, column: 1 });

    setTool('eyedropper');
    toolDown({ row: 0, column: 0 });
    toolUp();

    draw({ row: 4, column: 4 });

    assert.equal(getCell(0, 0), RED);
    assert.equal(getCell(0, 1), BLUE);
    assert.equal(getCell(4, 4), RED);

    undo();

    assert.equal(getCell(4, 4), EMPTY_CELL);
    assert.equal(getCell(0, 0), RED);
    assert.equal(getCell(0, 1), BLUE);
});

test('fill respects a pencil boundary and supports undo and redo', () => {
    draw(
        { row: 0, column: 2 },
        { row: 4, column: 2 },
    );

    const boundaryGrid = copyGrid();

    setTool('fill');
    setColor(BLUE);
    draw({ row: 0, column: 0 });

    for (let row = 0; row < 5; row++) {
        assert.equal(getCell(row, 0), BLUE);
        assert.equal(getCell(row, 1), BLUE);
        assert.equal(getCell(row, 2), RED);
        assert.equal(getCell(row, 3), EMPTY_CELL);
        assert.equal(getCell(row, 4), EMPTY_CELL);
    }

    const filledGrid = copyGrid();

    undo();
    assert.deepEqual(copyGrid(), boundaryGrid);

    redo();
    assert.deepEqual(copyGrid(), filledGrid);
});

test('drawing after undo removes the previous redo history', () => {
    draw({ row: 0, column: 0 });

    setColor(BLUE);
    draw({ row: 1, column: 1 });

    undo();

    assert.equal(getCell(0, 0), RED);
    assert.equal(getCell(1, 1), EMPTY_CELL);
    assert.equal(canRedo(), true);

    setColor(GREEN);
    draw({ row: 2, column: 2 });

    assert.equal(canRedo(), false);

    redo();

    assert.equal(getCell(0, 0), RED);
    assert.equal(getCell(1, 1), EMPTY_CELL);
    assert.equal(getCell(2, 2), GREEN);
});

test('using the eraser on an empty canvas does not create history', () => {
    const emptyGrid = copyGrid();

    setTool('eraser');

    draw(
        { row: 0, column: 0 },
        { row: 4, column: 4 },
    );

    assert.deepEqual(copyGrid(), emptyGrid);
    assert.equal(canUndo(), false);
    assert.equal(canRedo(), false);
});

test('drawing the same color twice creates only one undo step', () => {
    const initialGrid = copyGrid();

    draw({ row: 2, column: 2 });
    draw({ row: 2, column: 2 });

    assert.equal(getCell(2, 2), RED);

    undo();

    assert.deepEqual(copyGrid(), initialGrid);
    assert.equal(canUndo(), false);
});

test('erasing an empty cell after undo preserves redo history', () => {
    draw({ row: 2, column: 2 });

    undo();
    assert.equal(canRedo(), true);

    setTool('eraser');
    draw({ row: 0, column: 0 });

    assert.equal(canRedo(), true);
    assert.equal(canUndo(), false);

    redo();

    assert.equal(getCell(2, 2), RED);
});

test('filling an area with the same color does not create history', () => {
    setTool('fill');

    draw({ row: 0, column: 0 });

    const filledGrid = copyGrid();

    draw({ row: 2, column: 2 });

    assert.deepEqual(copyGrid(), filledGrid);

    undo();

    for (const row of copyGrid()) {
        for (const cell of row) {
            assert.equal(cell, EMPTY_CELL);
        }
    }

    assert.equal(canUndo(), false);
});

test('undo and redo preserve the alpha of overlapping strokes', () => {
    setBlend(true);
    setColor('#ff000080');

    draw({ row: 2, column: 2 });

    const firstStroke = copyGrid();

    assert.equal(getCell(2, 2), '#ff000080');

    draw({ row: 2, column: 2 });

    const secondStroke = copyGrid();

    assert.equal(getCell(2, 2), '#ff0000c0');

    undo();
    assert.deepEqual(copyGrid(), firstStroke);

    redo();
    assert.deepEqual(copyGrid(), secondStroke);
});

test('a large eraser removes only the cells within its stroke', () => {
    setTool('fill');
    draw({ row: 0, column: 0 });

    const filledGrid = copyGrid();

    setTool('eraser');
    setStrokeSize(3);
    setStrokeShape('square');

    draw({ row: 2, column: 2 });

    for (let row = 0; row < 5; row++) {
        for (let column = 0; column < 5; column++) {
            const insideEraser =
                row >= 1 && row <= 3 &&
                column >= 1 && column <= 3;

            assert.equal(
                getCell(row, column),
                insideEraser ? EMPTY_CELL : RED,
            );
        }
    }

    undo();
    assert.deepEqual(copyGrid(), filledGrid);
});