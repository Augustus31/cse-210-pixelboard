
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
    clearHistory,
} from '../src/canvas/history.js';

const RED = '#ff0000ff';
const BLUE = '#0000ffff';

const CANVAS_SIZES = [32, 64, 128, 256];
const MAX_SIZE = Math.max(...CANVAS_SIZES);
const MID = MAX_SIZE / 2;

beforeEach(() => {
    setGridSize(MAX_SIZE, MAX_SIZE);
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

function countColor(color) {
    let count = 0;

    for (const row of copyGrid()) {
        for (const cell of row) {
            if (cell === color) {
                count++;
            }
        }
    }

    return count;
}

for (const size of CANVAS_SIZES) {
    test(`fill colors every cell of a ${size} x ${size} canvas`, () => {
        setGridSize(size, size);
        setTool('fill');

        draw({ row: 0, column: 0 });

        assert.equal(countColor(RED), size * size);
        assert.equal(countColor(EMPTY_CELL), 0);
    });
}

test('a horizontal stroke spans the maximum canvas width', () => {
    draw(
        { row: MID, column: 0 },
        { row: MID, column: MAX_SIZE - 1 },
    );

    assert.equal(countColor(RED), MAX_SIZE);

    for (let column = 0; column < MAX_SIZE; column++) {
        assert.equal(getCell(MID, column), RED);
    }
});

test('a diagonal stroke spans the maximum canvas dimensions', () => {
    draw(
        { row: 0, column: 0 },
        { row: MAX_SIZE - 1, column: MAX_SIZE - 1 },
    );

    assert.equal(countColor(RED), MAX_SIZE);

    for (let i = 0; i < MAX_SIZE; i++) {
        assert.equal(getCell(i, i), RED);
    }
});

test('fill respects a boundary across a maximum-size canvas', () => {
    draw(
        { row: 0, column: MID },
        { row: MAX_SIZE - 1, column: MID },
    );

    setTool('fill');
    setColor(BLUE);
    draw({ row: 0, column: 0 });

    assert.equal(countColor(BLUE), MAX_SIZE * MID);
    assert.equal(countColor(RED), MAX_SIZE);
    assert.equal(
        countColor(EMPTY_CELL),
        MAX_SIZE * (MAX_SIZE - MID - 1),
    );
});

test('a maximum-size fill can be undone and redone', () => {
    const initialGrid = copyGrid();

    setTool('fill');
    draw({ row: 0, column: 0 });

    const filledGrid = copyGrid();

    assert.equal(countColor(RED), MAX_SIZE * MAX_SIZE);

    undo();
    assert.deepEqual(copyGrid(), initialGrid);

    redo();
    assert.deepEqual(copyGrid(), filledGrid);
});

test('repeated drawing and undo operations preserve the canvas', () => {
    const initialGrid = copyGrid();

    for (let i = 0; i < 10; i++) {
        draw(
            { row: i, column: 0 },
            { row: i, column: MAX_SIZE - 1 },
        );
    }

    assert.equal(countColor(RED), MAX_SIZE * 10);

    const drawnGrid = copyGrid();

    for (let i = 0; i < 10; i++) {
        undo();
    }

    assert.deepEqual(copyGrid(), initialGrid);

    for (let i = 0; i < 10; i++) {
        redo();
    }

    assert.deepEqual(copyGrid(), drawnGrid);
});
