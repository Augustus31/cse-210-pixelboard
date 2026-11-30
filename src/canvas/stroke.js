/**
 * The cells that the pencil or the eraser changes. Nothing here changes the grid.
 * A cell in a list can be outside the grid. setCell() ignores those cells.
 * @module canvas/stroke
 */

export const STROKE_SHAPES = ['square', 'round'];

// stampRow and stampColumn start at 0 at the top left of the stamp.
function isInRoundStamp(stampRow, stampColumn, size) {

  // A radius of exactly size / 2 makes a size 3 stamp a full square, so use a smaller radius
  const radius = size / 2 - 0.25;

  const distanceX = stampColumn + 0.5 - size / 2;
  const distanceY = stampRow + 0.5 - size / 2;

  const distanceSquared = distanceX * distanceX + distanceY * distanceY;
  return distanceSquared <= radius * radius;
}

/**
 * One stamp: the tool pressed on one cell, with no movement.
 * For an even size, the stamp cannot have one center cell.
 * The pointer cell is then the top left cell of the 2 x 2 center.
 * @param {number} [size=1] - In cells
 * @param {'square'|'round'} [shape='square']
 * @returns {{row: number, column: number}[]}
 */
export function stampCells(row, column, size = 1, shape = 'square') {

  const offset = Math.floor((size - 1) / 2);
  const top = row - offset;
  const left = column - offset;

  const cells = [];
  for (let stampRow = 0; stampRow < size; stampRow++) {
    for (let stampColumn = 0; stampColumn < size; stampColumn++) {
      let isInStamp = true;
      if (shape === 'round') {
        isInStamp = isInRoundStamp(stampRow, stampColumn, size);
      }
      if (isInStamp) {
        cells.push({ row: top + stampRow, column: left + stampColumn });
      }
    }
  }
  return cells;
}

/**
 * The Bresenham line algorithm.
 * Pointer events arrive slower than a fast stroke moves. This line fills the gap
 * between the cell of the last event and the cell of the current event.
 * @returns {{row: number, column: number}[]} In order, with the first and last cell
 */
export function lineCells(fromRow, fromColumn, toRow, toColumn) {
  const rowDistance = Math.abs(toRow - fromRow);
  const columnDistance = Math.abs(toColumn - fromColumn);

  let rowStep = 1;
  if (toRow < fromRow) {
    rowStep = -1;
  }
  let columnStep = 1;
  if (toColumn < fromColumn) {
    columnStep = -1;
  }

  const cells = [];
  let row = fromRow;
  let column = fromColumn;

  // How far the current cell is from the ideal line
  let error = columnDistance - rowDistance;

  while (true) {
    cells.push({ row, column });

    const isAtEnd = row === toRow && column === toColumn;
    if (isAtEnd) break;

    const doubleError = error * 2;

    if (doubleError > -rowDistance) {
      error = error - rowDistance;
      column = column + columnStep;
    }

    if (doubleError < columnDistance) {
      error = error + columnDistance;
      row = row + rowStep;
    }
  }
  return cells;
}

/**
 * One stamp for each cell on the line. Each cell is in the list one time only.
 * @param {number} [size=1] - In cells
 * @param {'square'|'round'} [shape='square']
 * @returns {{row: number, column: number}[]}
 */
export function strokeCells(fromRow, fromColumn, toRow, toColumn, size = 1, shape = 'square') {
  const cells = [];

  // 'row,column' keys
  const usedCells = new Set();

  const centerCells = lineCells(fromRow, fromColumn, toRow, toColumn);
  for (const center of centerCells) {
    const stamp = stampCells(center.row, center.column, size, shape);
    for (const cell of stamp) {
      const key = `${cell.row},${cell.column}`;
      if (usedCells.has(key)) continue;
      usedCells.add(key);
      cells.push(cell);
    }
  }
  return cells;
}
