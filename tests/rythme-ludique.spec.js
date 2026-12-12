const { test, expect, cellule, rubrique } = require('./outils/base');

const lignes = (page) => page.locator('#grid .bar').first().locator('.rl');

test.describe('Rythme simple et ludique', () => {
  test('trois sons au départ, « Plus de sons » montre le reste', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('poumtchak.rythme.tous', '0'));
    await page.reload();
    await rubrique(page, 'Rythme');
    await page.locator('#barBar').getByRole('button', { name: 'Vider cette mesure' }).click();
    await expect(lignes(page)).toHaveCount(3);
    const plus = page.locator('#rhAllBtn');
    // dix sons en tout depuis la ride et la splash : trois montrés, sept de plus
    await expect(plus).toHaveText('+ Plus de sons (7)');
    await plus.click();
    await expect(lignes(page)).toHaveCount(10);
    await cellule(page, 'tim', 0).click();
    await plus.click();
    // un son écrit reste visible
    await expect(lignes(page)).toHaveCount(4);
    await expect(page.locator('#grid .rl[data-id="tim"]').first()).toBeVisible();
  });

  test('glisser le doigt remplit une ligne, Annuler revient en arrière', async ({ page }) => {
    await page.locator('#barBar').getByRole('button', { name: 'Vider cette mesure' }).click();
    await cellule(page, 'tss', 0).evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const a = await cellule(page, 'tss', 0).boundingBox();
    const b = await cellule(page, 'tss', 7).boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
    await page.mouse.up();
    for (let s = 0; s < 8; s++) await expect(cellule(page, 'tss', s)).toHaveAttribute('aria-pressed', 'true');
    // la ligne d'en dessous n'est pas touchée
    await expect(page.locator('#grid .cell[data-id="tchak"].on')).toHaveCount(0);
    await expect(page.locator('#txtPhrase')).toHaveValue(/^tss tss tss tss tss tss tss tss/);
    await page.locator('#rhUndo').click();
    await expect(page.locator('#grid .cell.on')).toHaveCount(0);
    await page.locator('#rhUndo').click();
    // avant « Vider » : le rythme Rock du départ
    await expect(cellule(page, 'poum', 0)).toHaveAttribute('aria-pressed', 'true');
  });

  test('le dé écrit un rythme qui tient debout, et le nom d\'un son se joue', async ({ page }) => {
    for (let i = 0; i < 5; i++) {
      await page.locator('#rhDice').click();
      await expect(cellule(page, 'poum', 0)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#grid .cell[data-id="tchak"].on').first()).toBeVisible();
    }
    await expect(page.locator('#rhFun')).toContainText('nouveau rythme');
    await expect(page.locator('#patterns [aria-pressed="true"]')).toHaveCount(0);
    await page.locator('#grid .rl[data-id="poum"]').first().click();
    await expect(page.locator('#rhUndo')).toBeEnabled();
  });
});
