/**
 * The stroke controls of the pencil, the eraser and the line.
 * @module canvas/UI/strokePanelUI
 */
import {
  strokeSize, strokeShape, setStrokeSize, setStrokeShape, subscribe,
} from '../tools/main.js';
import { STROKE_SHAPES } from '../stroke.js';
import { createBlendToggle } from './blendToggleUI.js';

const SHAPE_LABELS = {
  square: 'Square',
  round: 'Round',
};

// In cells
const MIN_SIZE = 1;

/**
 * The controls also change when other code changes the stroke.
 * @param {HTMLElement|string} container - An element or a CSS selector
 * @param {Object} [options]
 * @param {number} [options.maxSize=16] - In cells
 * @param {boolean} [options.showSizeInput=true] - false shows only the slider and the shapes
 * @param {string|null} [options.sizeLabel=null] - A word on the slider line, for example 'Size'
 * @param {boolean} [options.showBlendToggle=false] - The blend button, before the shapes
 * @returns {{element: HTMLElement, destroy: () => void}}
 */
export function createStrokePanel(container, {
  maxSize = 16, showSizeInput = true, sizeLabel = null, showBlendToggle = false,
} = {}) {
  let containerElement = container;
  if (typeof container === 'string') {
    containerElement = document.querySelector(container);
  }

  const element = document.createElement('div');
  element.className = 'canvas-stroke-panel';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'Stroke settings');

  // --- size slider ---

  const sizeSlider = document.createElement('input');
  sizeSlider.type = 'range';
  sizeSlider.className = 'canvas-stroke-slider';
  sizeSlider.min = String(MIN_SIZE);
  sizeSlider.max = String(maxSize);
  sizeSlider.step = '1';
  sizeSlider.setAttribute('aria-label', 'Stroke size');

  if (sizeLabel === null) {
    element.append(sizeSlider);
  } else {
    const sizeRow = document.createElement('label');
    sizeRow.className = 'stroke-size-row';
    const labelText = document.createElement('span');
    labelText.className = 'stroke-size-label';
    labelText.textContent = sizeLabel;
    sizeRow.append(labelText);
    sizeRow.append(sizeSlider);
    element.append(sizeRow);
  }

  function onSliderInput() {
    setStrokeSize(Number(sizeSlider.value));
  }
  sizeSlider.addEventListener('input', onSliderInput);

  // --- size number input ---

  const sizeInput = document.createElement('input');
  sizeInput.type = 'number';
  sizeInput.className = 'canvas-stroke-size';
  sizeInput.min = String(MIN_SIZE);
  sizeInput.max = String(maxSize);
  sizeInput.step = '1';
  sizeInput.setAttribute('aria-label', 'Stroke size number');
  if (showSizeInput) {
    element.append(sizeInput);
  }

  // Text that is not a number gives the current stroke size.
  function sizeFromText(text) {
    const typedNumber = Number(text);
    if (text === '' || Number.isFinite(typedNumber) == false) {
      return strokeSize;
    }

    let size = Math.round(typedNumber);
    if (size < MIN_SIZE) {
      size = MIN_SIZE;
    }
    if (size > maxSize) {
      size = maxSize;
    }
    return size;
  }

  function onSizeChange() {
    const size = sizeFromText(sizeInput.value);
    setStrokeSize(size);

    // Show the valid size, also when the stroke size did not change
    sizeInput.value = String(size);
  }
  sizeInput.addEventListener('change', onSizeChange);

  let blendToggle = null;
  if (showBlendToggle) {
    blendToggle = createBlendToggle(element);
  }

  // --- shape buttons ---

  const shapeButtons = {};

  function createShapeButton(shape) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button canvas-stroke-shape';
    button.textContent = SHAPE_LABELS[shape];
    button.dataset.shape = shape;

    function onClick() {
      setStrokeShape(shape);
    }
    button.addEventListener('click', onClick);

    return button;
  }

  for (const shape of STROKE_SHAPES) {
    const button = createShapeButton(shape);
    shapeButtons[shape] = button;
    element.append(button);
  }

  function show(size, activeShape) {
    sizeSlider.value = String(size);
    sizeInput.value = String(size);
    for (const shape of STROKE_SHAPES) {
      const isActive = shape === activeShape;
      shapeButtons[shape].setAttribute('aria-pressed', String(isActive));
      shapeButtons[shape].classList.toggle('active', isActive);
    }
  }

  show(strokeSize, strokeShape);
  containerElement.append(element);

  function onToolChange(state) {
    show(state.strokeSize, state.strokeShape);
  }
  const unsubscribe = subscribe(onToolChange);

  function destroy() {
    unsubscribe();
    if (blendToggle !== null) {
      blendToggle.destroy();
    }
    element.remove();
  }

  return { element, destroy };
}
