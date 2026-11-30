import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { scale, panX, panY, setSizes, zoomTo, resetZoom } from '../src/canvas/zoom.js';
import { createZoom } from '../src/canvas/UI/zoomUI.js';
import { createZoomControls } from '../src/canvas/UI/zoomControlsUI.js';
import { createShortcuts } from '../src/canvas/UI/shortcutsUI.js';

/** A stand-in for a DOM element. Node has no DOM, so the tests use this. */
class FakeElement extends EventTarget {
  constructor() {
    super();
    this.children = [];
    this.attributes = {};
    this.style = {};
    this.parent = null;
    this.clientWidth = 0;
    this.clientHeight = 0;
    this.clientLeft = 0;
    this.clientTop = 0;
    this.offsetWidth = 0;
    this.offsetHeight = 0;
    this.capturedPointerIds = [];
  }

  append(child) {
    this.children.push(child);
    child.parent = this;
  }

  remove() {
    if (this.parent === null) return;
    this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  setPointerCapture(pointerId) {
    this.capturedPointerIds.push(pointerId);
  }

  // The viewport is at (50, 20) in the window
  getBoundingClientRect() {
    return { left: 50, top: 20, width: this.clientWidth, height: this.clientHeight };
  }

  click() {
    this.dispatchEvent(new Event('click'));
  }
}

before(() => {
  globalThis.document = {
    createElement: () => new FakeElement(),
  };
});

after(() => {
  delete globalThis.document;
});

/** Makes a 400 x 400 viewport with 400 x 400 content, at scale 1. */
function setUp() {
  setSizes(400, 400, 400, 400);
  resetZoom();

  const viewport = new FakeElement();
  viewport.clientWidth = 400;
  viewport.clientHeight = 400;
  const content = new FakeElement();
  content.offsetWidth = 400;
  content.offsetHeight = 400;
  return { viewport, content };
}

/** Sends one event with the given values to a target. */
function send(target, type, values) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, values);
  target.dispatchEvent(event);
  return event;
}

describe('createZoom', () => {
  test('the content gets the transform of the zoom state', () => {
    const { viewport, content } = setUp();
    const zoom = createZoom(viewport, content);
    assert.equal(content.style.transformOrigin, '0 0');
    assert.equal(content.style.transform, 'translate(0px, 0px) scale(1)');
    zoomTo(2);
    assert.equal(content.style.transform, 'translate(-200px, -200px) scale(2)');
    zoom.destroy();
  });

  test('content smaller than the viewport is in the center', () => {
    const { viewport, content } = setUp();
    content.offsetWidth = 200;
    content.offsetHeight = 100;
    const zoom = createZoom(viewport, content);
    assert.equal(content.style.transform, 'translate(100px, 150px) scale(1)');
    zoom.destroy();
  });

  test('measure reads the sizes again', () => {
    const { viewport, content } = setUp();
    const zoom = createZoom(viewport, content);
    content.offsetWidth = 200;
    content.offsetHeight = 200;
    zoom.measure();
    assert.equal(content.style.transform, 'translate(100px, 100px) scale(1)');
    zoom.destroy();
  });

  test('scaleContent false moves the content without a scale', () => {
    const { viewport, content } = setUp();
    const zoom = createZoom(viewport, content, { scaleContent: false });
    zoomTo(2);
    assert.equal(content.style.transform, 'translate(-200px, -200px)');
    zoom.destroy();
  });

  test('getContentSize gives the content size in place of offsetWidth and offsetHeight', () => {
    const { viewport, content } = setUp();
    const zoom = createZoom(viewport, content, {
      getContentSize: () => ({ width: 200, height: 100 }),
    });
    assert.equal(content.style.transform, 'translate(100px, 150px) scale(1)');
    zoom.destroy();
  });

  test('the wheel zooms in around the pointer, and the page does not scroll', () => {
    const { viewport, content } = setUp();
    const zoom = createZoom(viewport, content);

    // The window position (150, 320) is the viewport position (100, 300)
    const event = send(viewport, 'wheel', { deltaY: -100, clientX: 150, clientY: 320 });
    assert.equal(event.defaultPrevented, true);
    assert.equal(scale, 1.5);
    assert.equal(100 * scale + panX, 100);
    assert.equal(300 * scale + panY, 300);
    zoom.destroy();
  });

  test('a drag with the right button moves the content', () => {
    const { viewport, content } = setUp();
    const zoom = createZoom(viewport, content);
    zoomTo(2);
    send(viewport, 'pointerdown', { button: 2, pointerId: 1, clientX: 100, clientY: 100 });
    send(viewport, 'pointermove', { pointerId: 1, clientX: 130, clientY: 80 });
    assert.equal(panX, -170);
    assert.equal(panY, -220);
    assert.deepEqual(viewport.capturedPointerIds, [1]);
    send(viewport, 'pointerup', { pointerId: 1 });
    send(viewport, 'pointermove', { pointerId: 1, clientX: 200, clientY: 200 });
    assert.equal(panX, -170);
    zoom.destroy();
  });

  test('a drag with the main button does not move the content', () => {
    const { viewport, content } = setUp();
    const zoom = createZoom(viewport, content);
    zoomTo(2);
    send(viewport, 'pointerdown', { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    send(viewport, 'pointermove', { pointerId: 1, clientX: 130, clientY: 80 });
    assert.equal(panX, -200);
    zoom.destroy();
  });

  test('the browser menu does not open', () => {
    const { viewport, content } = setUp();
    const zoom = createZoom(viewport, content);
    const event = send(viewport, 'contextmenu', {});
    assert.equal(event.defaultPrevented, true);
    zoom.destroy();
  });

  test('after destroy, the wheel does nothing and the transform is removed', () => {
    const { viewport, content } = setUp();
    const zoom = createZoom(viewport, content);
    zoom.destroy();
    send(viewport, 'wheel', { deltaY: -100, clientX: 150, clientY: 320 });
    assert.equal(scale, 1);
    assert.equal(content.style.transform, '');
  });
});

describe('createZoomControls', () => {
  test('shows the scale in percent, also after a change', () => {
    setUp();
    const container = new FakeElement();
    const { element, destroy } = createZoomControls(container);
    assert.deepEqual(container.children, [element]);
    const scaleText = element.children[1];
    assert.equal(scaleText.textContent, '100%');
    zoomTo(2.5);
    assert.equal(scaleText.textContent, '250%');
    destroy();
  });

  test('the buttons zoom out, zoom in, and reset', () => {
    setUp();
    const container = new FakeElement();
    const { element, destroy } = createZoomControls(container);
    const zoomOutButton = element.children[0];
    const zoomInButton = element.children[2];
    const resetButton = element.children[3];
    zoomInButton.click();
    zoomInButton.click();
    assert.equal(scale, 1.2 * 1.2);
    zoomOutButton.click();
    assert.equal(element.children[1].textContent, '120%');
    resetButton.click();
    assert.equal(scale, 1);
    destroy();
  });

  test('destroy removes the controls and stops the updates', () => {
    setUp();
    const container = new FakeElement();
    const { element, destroy } = createZoomControls(container);
    destroy();
    assert.deepEqual(container.children, []);
    zoomTo(3);
    assert.equal(element.children[1].textContent, '100%');
  });
});

describe('zoom shortcuts', () => {
  test('+ and = zoom in, - zooms out, and 0 resets', () => {
    setUp();
    const target = new EventTarget();
    const { destroy } = createShortcuts(target);
    send(target, 'keydown', { key: '+' });
    send(target, 'keydown', { key: '=' });
    assert.equal(scale, 1.2 * 1.2);
    send(target, 'keydown', { key: '-' });
    assert.equal(Math.round(scale * 100), 120);
    const event = send(target, 'keydown', { key: '0' });
    assert.equal(scale, 1);
    assert.equal(event.defaultPrevented, true);
    destroy();
  });

  test('Ctrl with a zoom key is left for the browser zoom', () => {
    setUp();
    const target = new EventTarget();
    const { destroy } = createShortcuts(target);
    const event = send(target, 'keydown', { key: '=', ctrlKey: true });
    assert.equal(scale, 1);
    assert.equal(event.defaultPrevented, false);
    destroy();
  });
});
