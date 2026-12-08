import { expect, test } from './fixtures';
import { REFERENCE_BOARD_TEXT } from '../../config/assets_config';
import { playManifestRoute } from '../../config/game_config';
import { GENERATION_PANEL_TEXT, GENERATION_TOAST_TEXT } from '../../config/generation_config';
import { addNote, createProject, panel, uploadPng, usePreset } from './helpers';
import { mockGeneration } from './mocks';

// Phase 10: the whole loop in one go, for both platform focuses. Create a project → add
// references → tick them → generate (fal.ai mocked) → save → the new asset runs in the Device
// Preview on the phone and in the desktop window. The other core flows have their own specs:
// image ad + commercial (promo.spec), layout presets (workspace.spec, settings.spec), web and
// native export (export.spec).

const text = GENERATION_PANEL_TEXT;

for (const focus of ['mobile_first', 'web_first'] as const) {
  test(`${focus}: references → generate → save → Device Preview`, async ({ page, request }) => {
    const mock = await mockGeneration(page);
    await createProject(page, `Journey ${focus}`, focus);
    const projectId = new URL(page.url()).searchParams.get('project')!;

    // References: a note and an image, both ticked.
    await addNote(page, 'A courier with a cracked neon visor.', 'Courier notes');
    await uploadPng(page, 'Courier sketch.png');
    const board = panel(page, 'referenceBoard');
    for (const name of ['Courier notes', 'Courier sketch']) {
      await board
        .getByRole('checkbox', { name: REFERENCE_BOARD_TEXT.select(name), exact: true })
        .check();
    }

    // Generate a Character from them.
    const gen = panel(page, 'generation');
    await expect(gen.getByText('1 note, 1 image selected')).toBeVisible();
    await gen.getByRole('combobox', { name: text.categoryLabel }).selectOption('character');
    await gen.getByLabel(text.messageLabel).fill('the courier, full body');
    await gen.getByRole('button', { name: text.generate, exact: true }).click();
    const entry = gen.locator('[data-job]').last();
    await expect(entry).toHaveAttribute('data-status', 'succeeded', { timeout: 20_000 });
    expect(mock.bodies).toHaveLength(1);

    // Save it to the library.
    await entry.getByRole('button', { name: text.save }).click();
    await expect(page.getByText(GENERATION_TOAST_TEXT.saved).first()).toBeVisible();

    // The game is rebuilt with the new Character (the uploaded sketch has no category, so the
    // game leaves it out).
    await expect
      .poll(async () => {
        const manifest = await (await request.get(playManifestRoute(projectId))).json();
        return manifest.assets?.length ?? 0;
      })
      .toBe(1);

    // It runs on the phone and in the desktop window, first in the order the focus sets.
    await usePreset(page, 'playtest');
    const frames = page.locator('iframe[data-device]');
    await expect(frames).toHaveCount(2);
    const order = focus === 'mobile_first' ? ['phone', 'desktop'] : ['desktop', 'phone'];
    expect(
      await frames.evaluateAll((els) => els.map((e) => e.getAttribute('data-device'))),
    ).toEqual(order);
    for (const device of ['phone', 'desktop']) {
      const play = page.frameLocator(`iframe[data-device="${device}"]`).locator('[data-play]');
      await expect(play).toHaveAttribute('data-state', 'running', { timeout: 30_000 });
      await expect(play).toHaveAttribute('data-assets', /^[^,]+$/);
    }
  });
}
