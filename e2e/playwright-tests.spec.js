
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function clickCanvas(page, x = 0.5, y = 0.5) {
    const box = await page.locator("#stage").boundingBox();

    await page.mouse.click(
        box.x + box.width * x,
        box.y + box.height * y
    );
}

async function selectTool(page, key) {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press(key);
}

async function exportDrawing(page) {
    const downloadPromise = page.waitForEvent("download");
    await page.locator("#save-png-button").click();

    const download = await downloadPromise;

    expect(await download.failure()).toBeNull();

    return await readFile(await download.path());
}

test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#toolbar button").first()).toBeVisible();
});

test("editor loads successfully", async ({ page }) => {
    await expect(page).toHaveTitle("Pixelboard");
    await expect(page.locator("#editor-view")).toBeVisible();
    await expect(page.locator("#stage")).toBeVisible();
    await expect(page.locator("#color-picker")).toBeVisible();
    await expect(page.locator("#toolbar")).toBeVisible();
    await expect(page.locator("#save-png-button")).toBeVisible();
});

test("grid size picker contains all supported sizes", async ({ page }) => {
    const options = page.locator("#size-select option");

    await expect(options).toHaveCount(4);
    await expect(options.nth(0)).toHaveAttribute("value", "32");
    await expect(options.nth(1)).toHaveAttribute("value", "64");
    await expect(options.nth(2)).toHaveAttribute("value", "128");
    await expect(options.nth(3)).toHaveAttribute("value", "256");
});

test("canceling a grid size change preserves the original size", async ({ page }) => {
    const sizePicker = page.locator("#size-select");
    const originalSize = await sizePicker.inputValue();
    const newSize = originalSize === "64" ? "128" : "64";

    await selectTool(page, "p");
    await clickCanvas(page);

    await sizePicker.selectOption(newSize);
    await expect(page.locator("#size-confirm")).toBeVisible();

    await page.locator("#size-cancel").click();

    await expect(page.locator("#size-confirm")).toBeHidden();
    await expect(sizePicker).toHaveValue(originalSize);
});

test("confirming a grid size change applies the new size", async ({ page }) => {
    const sizePicker = page.locator("#size-select");
    const originalSize = await sizePicker.inputValue();
    const newSize = originalSize === "64" ? "128" : "64";

    await selectTool(page, "p");
    await clickCanvas(page);

    await sizePicker.selectOption(newSize);
    await expect(page.locator("#size-confirm")).toBeVisible();

    await page.locator("#size-accept").click();

    await expect(page.locator("#size-confirm")).toBeHidden();
    await expect(sizePicker).toHaveValue(newSize);
});

test("drawing can be exported as a PNG", async ({ page }) => {
    await page.locator("#title-input").fill("Playwright Test Drawing");

    await selectTool(page, "p");
    await clickCanvas(page);

    const downloadPromise = page.waitForEvent("download");
    await page.locator("#save-png-button").click();

    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/\.png$/i);
    expect(await download.failure()).toBeNull();

    const data = await readFile(await download.path());

    expect(data.subarray(0, 8).toString("hex"))
        .toBe("89504e470d0a1a0a");
});

test("drawing additional pixels changes the drawing", async ({ page }) => {
    await selectTool(page, "p");
    await clickCanvas(page, 0.35, 0.35);

    const original = await exportDrawing(page);

    await selectTool(page, "p");
    await clickCanvas(page, 0.65, 0.65);

    const updated = await exportDrawing(page);

    expect(updated.equals(original)).toBe(false);
});

test("eraser removes a previously drawn pixel", async ({ page }) => {
    await selectTool(page, "p");
    await clickCanvas(page, 0.35, 0.35);

    const original = await exportDrawing(page);

    await selectTool(page, "p");
    await clickCanvas(page, 0.65, 0.65);

    const updated = await exportDrawing(page);

    expect(updated.equals(original)).toBe(false);

    await selectTool(page, "e");
    await clickCanvas(page, 0.65, 0.65);

    const erased = await exportDrawing(page);

    expect(erased.equals(original)).toBe(true);
});

test("undo and redo restore previous drawing states", async ({ page }) => {
    await selectTool(page, "p");
    await clickCanvas(page, 0.35, 0.35);

    const original = await exportDrawing(page);

    await selectTool(page, "p");
    await clickCanvas(page, 0.65, 0.65);

    const updated = await exportDrawing(page);

    expect(updated.equals(original)).toBe(false);

    await page.locator("#history-buttons")
        .getByRole("button", { name: /undo/i }).click();

    const undone = await exportDrawing(page);

    expect(undone.equals(original)).toBe(true);

    await page.locator("#history-buttons")
        .getByRole("button", { name: /redo/i }).click();

    const redone = await exportDrawing(page);

    expect(redone.equals(updated)).toBe(true);
});
