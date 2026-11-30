import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { color, setColor } from '../src/color/main.js';
import { createColorPicker } from '../src/color/UI/colorPickerUI.js';

// `color` is shared module state, so each test starts from a known color.
const START = '#123456ff';

/** A stand-in for iro.Color. It counts how many times the code sets the color. */
class FakeColor {
  constructor(hex) {
    this.value = hex;
    this.setCount = 0;
  }

  get hex8String() {
    return this.value;
  }

  set hex8String(hex) {
    this.value = hex;
    this.setCount = this.setCount + 1;
  }
}

/** A stand-in for iro.ColorPicker. iro.js needs a browser, so the tests do not use it. */
class FakePicker {
  constructor(container, options) {
    this.container = container;
    this.options = options;
    this.color = new FakeColor(options.color);
    this.listeners = new Map();
    this.removed = false;
    this.el = { remove: () => { this.removed = true; } };
  }

  on(eventName, listener) {
    this.listeners.set(eventName, listener);
  }

  resize(width) {
    this.resizedTo = width;
  }

  off(eventName, listener) {
    if (this.listeners.get(eventName) === listener) this.listeners.delete(eventName);
  }

  /** Acts like the user moving the wheel or the alpha bar to `hex`. */
  userPicks(hex) {
    this.color.value = hex;
    const listener = this.listeners.get('color:change');
    if (listener) listener(this.color);
  }
}

function makePicker(options = {}) {
  setColor(START);
  const colorPicker = createColorPicker('#picker', { ColorPicker: FakePicker, ...options });
  return colorPicker;
}

describe('createColorPicker setup', () => {
  test('the picker starts with the central color', () => {
    const { picker, destroy } = makePicker();
    assert.equal(picker.options.color, START);
    destroy();
  });

  test('the picker is put in the given container', () => {
    const { picker, destroy } = makePicker();
    assert.equal(picker.container, '#picker');
    destroy();
  });

  test('by default, the wheel and the brightness bar fit in 200 pixels', () => {
    const { picker, destroy } = makePicker();
    assert.equal(picker.options.width, 160);
    destroy();
  });

  test('the wheel and the brightness bar fit in a given width', () => {
    const { picker, destroy } = makePicker({ width: 150 });
    assert.equal(picker.options.width, 110);
    destroy();
  });

  test('the layout has a wheel, then a brightness bar, then an alpha bar', () => {
    const { picker, destroy } = makePicker();
    assert.equal(picker.options.layout.length, 3);
    assert.equal(picker.options.layout[1].options.sliderType, 'value');
    assert.equal(picker.options.layout[2].options.sliderType, 'alpha');
    destroy();
  });

  test('the brightness bar is vertical, at the right of the wheel', () => {
    const { picker, destroy } = makePicker();
    assert.equal(picker.options.layout[0].options.layoutDirection, 'horizontal');
    assert.equal(picker.options.layout[1].options.layoutDirection, 'horizontal');
    destroy();
  });

  test('the alpha bar is horizontal, below the wheel', () => {
    const { picker, destroy } = makePicker();
    assert.equal(picker.options.layout[2].options.layoutDirection, undefined);
    destroy();
  });
});

describe('resize', () => {
  test('resize makes the wheel and the brightness bar fit in the new width', () => {
    const colorPicker = makePicker();
    colorPicker.resize(300);
    assert.equal(colorPicker.picker.resizedTo, 260);
    colorPicker.destroy();
  });
});

describe('picker to central color', () => {
  test('a new color on the wheel changes the central color', () => {
    const { picker, destroy } = makePicker();
    picker.userPicks('#ff8800ff');
    assert.equal(color, '#ff8800ff');
    destroy();
  });

  test('after black, a new value on the brightness bar changes the central color', () => {
    const { picker, destroy } = makePicker();
    setColor('#000000');
    assert.equal(picker.color.hex8String, '#000000ff');
    picker.userPicks('#ff0000ff');
    assert.equal(color, '#ff0000ff');
    destroy();
  });

  test('a new value on the alpha bar changes the alpha of the central color', () => {
    const { picker, destroy } = makePicker();
    picker.userPicks('#12345680');
    assert.equal(color, '#12345680');
    picker.userPicks('#12345600');
    assert.equal(color, '#12345600');
    destroy();
  });
});

describe('central color to picker', () => {
  test('a new central color shows on the wheel', () => {
    const { picker, destroy } = makePicker();
    setColor('#00ff0080');
    assert.equal(picker.color.hex8String, '#00ff0080');
    destroy();
  });

  test('a #rrggbb central color shows on the wheel with full alpha', () => {
    const { picker, destroy } = makePicker();
    setColor('#00ff00');
    assert.equal(picker.color.hex8String, '#00ff00ff');
    destroy();
  });

  test('a color from the wheel is not set on the wheel again', () => {
    const { picker, destroy } = makePicker();
    picker.userPicks('#80808080');
    assert.equal(picker.color.setCount, 0);
    destroy();
  });

  test('an invalid central color does not change the wheel', () => {
    const { picker, destroy } = makePicker();
    setColor('banana');
    assert.equal(picker.color.hex8String, START);
    assert.equal(picker.color.setCount, 0);
    destroy();
  });
});

describe('destroy', () => {
  test('destroy removes the picker from the page', () => {
    const { picker, destroy } = makePicker();
    destroy();
    assert.equal(picker.removed, true);
  });

  test('after destroy, a central color change does not change the picker', () => {
    const { picker, destroy } = makePicker();
    destroy();
    setColor('#00ff00ff');
    assert.equal(picker.color.hex8String, START);
  });

  test('after destroy, the picker does not change the central color', () => {
    const { picker, destroy } = makePicker();
    destroy();
    picker.userPicks('#ff8800ff');
    assert.equal(color, START);
  });
});
