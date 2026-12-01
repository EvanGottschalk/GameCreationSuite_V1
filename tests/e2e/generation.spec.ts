import { expect, test, type Page, type Route } from './fixtures';
import { ASSET_TOAST_TEXT, INSPECTOR_TEXT, REFERENCE_BOARD_TEXT } from '../../config/assets_config';
import { E2E_BULK_UPLOAD_TIMEOUT_MS } from '../../config/dev_config';
import {
  GENERATION_ERRORS,
  GENERATION_PANEL_TEXT,
  GENERATION_TOAST_TEXT,
} from '../../config/generation_config';
import { addNote, createProject, panel, PNG, usePreset } from './helpers';

// fal.ai is mocked at the browser's network layer, so these tests cost nothing and don't need a
// key. The real routes are covered by unit tests with a fake provider.

const text = GENERATION_PANEL_TEXT;
const JOB = '123e4567-e89b-42d3-a456-426614174000';

interface Mock {
  bodies: Record<string, unknown>[];
  /** Status checks answered so far. */
  checks: number;
  failNext?: string;
}

/** Mocks the provider status and generate routes. Results reuse the first attached image. */
async function mockGeneration(page: Page): Promise<Mock> {
  const mock: Mock = { bodies: [], checks: 0 };
  await page.route('**/api/providers/status', (route) =>
    route.fulfill({
      json: { providers: { fal: { keyConfigured: true }, cloudflare: { keyConfigured: false } } },
    }),
  );
  await page.route(/\/api\/generate$/, async (route: Route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    mock.bodies.push(body);
    if (mock.failNext) {
      const error = mock.failNext;
      mock.failNext = undefined;
      return route.fulfill({ status: 502, json: { error } });
    }
    const images = body.images as { fileKey: string }[];
    return route.fulfill({
      status: 202,
      json: {
        jobId: JOB,
        endpointId: 'fal-ai/nano-banana-pro/edit',
        prompt: `Prompt for ${String(body.message)}`,
        promptShortened: false,
        imagesSent: images.length,
      },
    });
  });
  await page.route(/\/api\/generate\/[^/?]+\?/, (route) => {
    mock.checks += 1;
    const last = mock.bodies.at(-1) as { images: { fileKey: string }[] };
    // The first check is still running; the next one has finished.
    return route.fulfill({
      json:
        mock.checks % 2 === 1
          ? { status: 'running' }
          : {
              status: 'succeeded',
              file: {
                key: last.images[0].fileKey,
                mimeType: 'image/png',
                size: PNG.length,
                width: 1,
                height: 1,
              },
            },
    });
  });
  // The mocked result reuses a reference's file, so never delete it.
  await page.route('**/api/files/**', (route) =>
    route.request().method() === 'DELETE' ? route.fulfill({ status: 204 }) : route.continue(),
  );
  return mock;
}

test('3 of 10 notes and 3 of 10 images make an Item whose lineage lists the 6 inputs', async ({
  page,
}) => {
  const mock = await mockGeneration(page);
  await createProject(page, 'Generation test');
  const board = panel(page, 'referenceBoard');
  const gen = panel(page, 'generation');
  await expect(gen.getByText(text.emptyTitle)).toBeVisible();

  for (let n = 1; n <= 10; n++) await addNote(page, `Lore line number ${n}.`, `Note ${n}`);
  await page.getByLabel(REFERENCE_BOARD_TEXT.uploadLabel).setInputFiles(
    Array.from({ length: 10 }, (_, i) => ({
      name: `ref-${i + 1}.png`,
      mimeType: 'image/png',
      buffer: PNG,
    })),
  );
  await expect(page.getByText(ASSET_TOAST_TEXT.uploaded(10)).first()).toBeVisible({
    timeout: E2E_BULK_UPLOAD_TIMEOUT_MS,
  });

  const picks = ['Note 2', 'ref-4', 'Note 5', 'ref-7', 'Note 9', 'ref-1'];
  for (const name of picks) {
    await board
      .getByRole('checkbox', { name: REFERENCE_BOARD_TEXT.select(name), exact: true })
      .check();
  }
  await expect(gen.getByText('3 notes, 3 images selected')).toBeVisible();

  await gen.getByRole('combobox', { name: text.categoryLabel }).selectOption('item');
  await gen.getByLabel(text.messageLabel).fill('a sealed parcel with a glowing lock');
  // The prompt preview shows what the server will send.
  await gen.getByRole('button', { name: text.showPrompt }).click();
  await expect(gen.locator('pre')).toContainText('Create one Item asset for a video game.');
  await expect(gen.locator('pre')).toContainText('3. “ref-1”');

  await gen.getByRole('button', { name: text.generate, exact: true }).click();
  await expect(gen.getByLabel(text.messageLabel)).toHaveValue('');
  const entry = gen.locator('[data-job]').last();
  // Image jobs are checked every POLL_INTERVAL_MS.image; the mock finishes on the second check.
  await expect(entry).toHaveAttribute('data-status', 'running', { timeout: 10_000 });
  await expect(entry).toHaveAttribute('data-status', 'succeeded', { timeout: 10_000 });
  await expect(entry.getByRole('img', { name: text.resultLabel('Item') })).toBeVisible();

  const sent = mock.bodies[0] as {
    notes: { name: string }[];
    images: { name: string }[];
    category: { label: string };
  };
  expect(sent.notes.map((n) => n.name)).toEqual(['Note 2', 'Note 5', 'Note 9']);
  expect(sent.images.map((i) => i.name)).toEqual(['ref-4', 'ref-7', 'ref-1']);
  expect(sent.category.label).toBe('Item');

  await entry.getByRole('button', { name: text.save }).click();
  await expect(page.getByText(GENERATION_TOAST_TEXT.saved).first()).toBeVisible();
  await expect(entry.getByText(text.saved)).toBeVisible();

  // The saved asset opens in the Inspector with its lineage.
  await usePreset(page, 'review');
  const inspector = panel(page, 'inspector');
  await expect(inspector.getByLabel(INSPECTOR_TEXT.nameLabel)).toHaveValue(
    'A sealed parcel with a glowing lock',
  );
  const lineage = inspector.locator('section', { hasText: INSPECTOR_TEXT.lineageHeading });
  await expect(lineage.getByRole('listitem')).toHaveCount(6);
  for (const name of picks) {
    await expect(lineage.getByRole('button', { name, exact: true })).toBeVisible();
  }
  await lineage.getByRole('button', { name: INSPECTOR_TEXT.showPrompt }).click();
  await expect(lineage.locator('pre')).toHaveText('Prompt for a sealed parcel with a glowing lock');

  // The thread survives a reload.
  await usePreset(page, 'generate');
  await page.reload();
  await expect(panel(page, 'generation').locator('[data-job]')).toHaveCount(1);
  await expect(panel(page, 'generation').getByText(text.saved)).toBeVisible();
});

test('the panel explains what is missing and shows provider errors', async ({ page }) => {
  const mock = await mockGeneration(page);
  await createProject(page, 'Generation errors');
  const gen = panel(page, 'generation');
  const generate = gen.getByRole('button', { name: text.generate, exact: true });

  // Nothing to work from yet.
  await expect(generate).toBeDisabled();
  await expect(gen.getByText(text.needsInput)).toBeVisible();

  // Video loops need an image to start from.
  await gen.getByRole('combobox', { name: text.outputLabel }).selectOption('video_loop');
  await gen.getByLabel(text.messageLabel).fill('rain falls');
  await expect(gen.getByText(text.needsImage)).toBeVisible();
  await expect(generate).toBeDisabled();
  await expect(gen.getByRole('checkbox', { name: text.loopLabel })).toBeChecked();

  // A provider error lands in the thread, where the entry can be removed.
  await gen.getByRole('combobox', { name: text.outputLabel }).selectOption('image');
  await addNote(page, 'A quiet harbor at dawn.', 'Harbor');
  await panel(page, 'referenceBoard')
    .getByRole('checkbox', { name: REFERENCE_BOARD_TEXT.select('Harbor') })
    .check();
  await expect(gen.getByText(text.textOnly)).toBeVisible();

  // A model from a provider that isn't connected (mocked: Cloudflare) says what to add.
  const modelPicker = gen.getByRole('combobox', { name: text.modelLabel });
  const defaultModel = await modelPicker.inputValue();
  await modelPicker.selectOption('@cf/black-forest-labs/flux-2-klein-4b');
  await expect(
    gen.getByText(
      text.noKey('Cloudflare Workers AI', ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN']),
    ),
  ).toBeVisible();
  await expect(generate).toBeDisabled();
  await modelPicker.selectOption(defaultModel);
  await expect(generate).toBeEnabled();
  const error = GENERATION_ERRORS.providerSaid(
    'fal.ai',
    'User is locked. Reason: Exhausted balance.',
  );
  mock.failNext = error;
  await generate.click();
  const entry = gen.locator('[data-job]');
  await expect(entry).toHaveAttribute('data-status', 'failed');
  await expect(entry.getByText(error)).toBeVisible();
  await entry.getByRole('button', { name: text.remove }).click();
  await expect(entry).toHaveCount(0);
  await expect(gen.getByText(text.emptyTitle)).toBeVisible();
});
