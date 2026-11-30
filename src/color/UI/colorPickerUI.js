/**
 * A color wheel with a brightness bar and an alpha bar, made with iro.js.
 * @module color/UI/colorPickerUI
 */
import iro from '@jaames/iro';
import { color, setColor, subscribe } from '../main.js';

// iro.js width is only the wheel, so leave room for the brightness bar:
// slider 28px (iro default padding 6 * 2 + handle radius 8 * 2) + 12px margin
const BRIGHTNESS_BAR_SPACE = 28 + 12;

/**
 * Makes a color wheel, a brightness bar and an alpha bar inside a given container
 * @param {HTMLElement|string} container - The element (or a CSS selector) that holds the picker
 * @param {Object} [options]
 * @param {number} [options.width=200] - The width of the wheel and the brightness bar together
 *   200 fits the color panel of index.html.
 * @param {typeof iro.ColorPicker} [options.ColorPicker=iro.ColorPicker] - The picker class.
 *   Tests give a fake class here, because iro.js needs a browser.
 * @returns {{picker: iro.ColorPicker, resize: (width: number) => void, destroy: () => void}}
 *   The iro.js picker, a function that changes the total width, and a function that removes it
 */
export function createColorPicker(container, { width = 200, ColorPicker = iro.ColorPicker } = {}) {

  // make the wheel, the brightness bar and the alpha bar
  // layoutDirection 'horizontal' puts parts side by side, which makes the bar vertical
  const picker = new ColorPicker(container, {
    width: width - BRIGHTNESS_BAR_SPACE,
    color,
    layout: [
      {
        component: iro.ui.Wheel,
        options: { layoutDirection: 'horizontal' },
      },
      {
        component: iro.ui.Slider,
        options: { sliderType: 'value', layoutDirection: 'horizontal' },
      },
      {
        component: iro.ui.Slider,
        options: { sliderType: 'alpha' },
      },
    ],
  });

  // change central color during user interaction
  function onColorChange(iroColor) {
    setColor(iroColor.hex8String);
  }
  picker.on('color:change', onColorChange);

  // change wheel color when central color changes
  function onCentralColorChange(newColor) {
    const wheelColor = picker.color.hex8String;
    if (wheelColor === newColor) return;
    picker.color.hex8String = newColor;
  }
  const unsubscribe = subscribe(onCentralColorChange);

  // resize the wheel, keeping room for the brightness bar
  function resize(newWidth) {
    picker.resize(newWidth - BRIGHTNESS_BAR_SPACE);
  }

  function destroy() {
    unsubscribe();
    picker.off('color:change', onColorChange);
    picker.el.remove();
  }

  return { picker, resize, destroy };
}
