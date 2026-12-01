import { expect, test, type Page, type Route } from './fixtures';
import { ASSET_TOAST_TEXT, INSPECTOR_TEXT, REFERENCE_BOARD_TEXT } from '../../config/assets_config';
import { E2E_BULK_UPLOAD_TIMEOUT_MS } from '../../config/dev_config';
import { GENERATION_PANEL_TEXT, GENERATION_TOAST_TEXT } from '../../config/generation_config';
import {
  AD_COMPOSER_TEXT,
  AD_COMPOSER_TOAST_TEXT,
  PROMO_PANEL_TEXT,
  PROMO_PROMPT,
} from '../../config/promo_config';
import { createProject, panel, PNG, usePreset } from './helpers';

// fal.ai and Claude are mocked at the browser's network layer, so these tests cost nothing and
// need no keys. The real routes are covered by unit tests with fake providers.

const text = GENERATION_PANEL_TEXT;
const promo = PROMO_PANEL_TEXT;
const composer = AD_COMPOSER_TEXT;
const JOB = '123e4567-e89b-42d3-a456-426614174000';
const AD = {
  headline: 'Beat the flood',
  subline: 'Deliver across a drowning city',
  cta: 'Play now',
};

interface Mock {
  bodies: Record<string, unknown>[];
  copyBodies: Record<string, unknown>[];
  checks: number;
}

async function mockProviders(page: Page): Promise<Mock> {
  const mock: Mock = { bodies: [], copyBodies: [], checks: 0 };
  await page.route('**/api/providers/status', (route) =>
    route.fulfill({
      json: {
        providers: {
          fal: { keyConfigured: true },
          cloudflare: { keyConfigured: false },
          anthropic: { keyConfigured: true },
        },
      },
    }),
  );
  await page.route(/\/api\/generate$/, async (route: Route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    mock.bodies.push(body);
    return route.fulfill({
      status: 202,
      json: {
        jobId: JOB,
        endpointId: 'e',
        prompt: 'the prompt',
        promptShortened: false,
        imagesSent: 1,
      },
    });
  });
  // Finishes on the first check, reusing the first attached image as the result.
  await page.route(/\/api\/generate\/[^/?]+\?/, (route) => {
    mock.checks += 1;
    const last = mock.bodies.at(-1) as { images: { fileKey: string }[] };
    return route.fulfill({
      json: {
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
  await page.route('**/api/copy', (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    mock.copyBodies.push(body);
    const overlay = body.copyKindId === 'overlay';
    return route.fulfill({
      json: overlay
        ? { text: Object.values(AD).join('\n'), ad: AD, prompt: 'p', imagesSent: 1 }
        : { text: 'Headlines\nBeat the flood', prompt: 'p', imagesSent: 1 },
    });
  });
  await page.route('**/api/files/**', (route) =>
    route.request().method() === 'DELETE' ? route.fulfill({ status: 204 }) : route.continue(),
  );
  return mock;
}

test('a Character and a Setting make a 9:16 image ad, composed with Claude’s text and exported', async ({
  page,
}) => {
  const mock = await mockProviders(page);
  await createProject(page, 'Promo test');
  // The Promote layout opens the Generation panel in Promotional mode.
  await usePreset(page, 'promote');
  const gen = panel(page, 'generation');
  await expect(gen.getByRole('radio', { name: promo.purposes.promo })).toHaveAttribute(
    'aria-checked',
    'true',
  );

  const board = panel(page, 'referenceBoard');
  await page.getByLabel(REFERENCE_BOARD_TEXT.uploadLabel).setInputFiles([
    { name: 'Courier.png', mimeType: 'image/png', buffer: PNG },
    { name: 'Flooded city.png', mimeType: 'image/png', buffer: PNG },
  ]);
  await expect(page.getByText(ASSET_TOAST_TEXT.uploaded(2)).first()).toBeVisible({
    timeout: E2E_BULK_UPLOAD_TIMEOUT_MS,
  });
  for (const name of ['Courier', 'Flooded city']) {
    await board.getByRole('checkbox', { name: REFERENCE_BOARD_TEXT.select(name) }).check();
  }

  await gen.getByRole('combobox', { name: promo.promoTypeLabel }).selectOption('image_ad');
  await gen.getByRole('combobox', { name: promo.formatLabel }).selectOption('vertical');
  await gen.getByRole('button', { name: text.showPrompt }).click();
  await expect(gen.locator('pre')).toContainText(PROMO_PROMPT.noText);
  await gen.getByRole('button', { name: text.generate, exact: true }).click();

  const entry = gen.locator('[data-job]').last();
  await expect(entry).toHaveAttribute('data-status', 'succeeded', { timeout: 10_000 });
  const sent = mock.bodies[0] as {
    aspectRatio: string;
    category: unknown;
    promo: { type: { label: string } };
    images: { name: string }[];
  };
  expect(sent).toMatchObject({ aspectRatio: '9:16', category: null });
  expect(sent.promo.type.label).toBe('Image ad');
  expect(sent.images.map((i) => i.name)).toEqual(['Courier', 'Flooded city']);

  await entry.getByRole('button', { name: text.save }).click();
  await expect(page.getByText(GENERATION_TOAST_TEXT.saved).first()).toBeVisible();

  // The saved ad opens in Preview; compose it.
  const preview = panel(page, 'preview');
  await preview.getByRole('button', { name: composer.open }).click();
  const form = preview.getByRole('form', { name: composer.heading });
  await form.getByRole('button', { name: composer.write }).click();
  await expect(form.getByLabel(composer.headlineLabel)).toHaveValue(AD.headline);
  await expect(form.getByLabel(composer.ctaLabel)).toHaveValue(AD.cta);
  expect(mock.copyBodies[0]).toMatchObject({ copyKindId: 'overlay' });
  await expect(
    preview.getByRole('img', { name: composer.previewLabel('Vertical (9:16)') }),
  ).toHaveAttribute('width', '1080');

  const download = page.waitForEvent('download');
  await form.getByRole('button', { name: composer.export }).click();
  expect((await download).suggestedFilename()).toMatch(/ - vertical\.png$/);
  await expect(page.getByText(AD_COMPOSER_TOAST_TEXT.exported).first()).toBeVisible();

  await form.getByRole('button', { name: composer.save }).click();
  await expect(page.getByText(AD_COMPOSER_TOAST_TEXT.saved).first()).toBeVisible();

  // The composed ad is a Promotional asset made from the generated image.
  await usePreset(page, 'review');
  const inspector = panel(page, 'inspector');
  await expect(inspector.getByLabel(INSPECTOR_TEXT.purposeLabel)).toHaveValue('promo');
  await expect(inspector.getByLabel(INSPECTOR_TEXT.promoTypeLabel)).toHaveValue('image_ad');
  const lineage = inspector.locator('section', { hasText: INSPECTOR_TEXT.lineageHeading });
  await expect(lineage.getByRole('listitem')).toHaveCount(1);
});

test('a commercial and ad copy come from the same references', async ({ page }) => {
  const mock = await mockProviders(page);
  await createProject(page, 'Commercial test');
  const gen = panel(page, 'generation');
  await gen.getByRole('radio', { name: promo.purposes.promo }).click();
  await page.getByLabel(REFERENCE_BOARD_TEXT.uploadLabel).setInputFiles({
    name: 'Courier.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await expect(page.getByText(ASSET_TOAST_TEXT.uploaded(1)).first()).toBeVisible();
  await panel(page, 'referenceBoard')
    .getByRole('checkbox', { name: REFERENCE_BOARD_TEXT.select('Courier') })
    .check();

  // Multi-scene trailers are listed as coming soon.
  const promoType = gen.getByRole('combobox', { name: promo.promoTypeLabel });
  await expect(promoType.locator('option[disabled]')).toContainText(promo.trailersSoon);
  await promoType.selectOption('commercial');
  await expect(gen.getByText(promo.commercialStart('Courier'))).toBeVisible();
  await gen.getByRole('button', { name: text.generate, exact: true }).click();
  await expect(gen.locator('[data-job]').last()).toHaveAttribute('data-status', 'succeeded', {
    timeout: 15_000,
  });
  expect(mock.bodies[0]).toMatchObject({ outputType: 'video', loop: false });
  await gen.locator('[data-job]').last().getByRole('button', { name: text.save }).click();
  await expect(page.getByText(GENERATION_TOAST_TEXT.saved).first()).toBeVisible();

  // Ad copy is written by Claude and saved as a note.
  await promoType.selectOption('ad_copy');
  await gen.getByRole('combobox', { name: promo.copyKindLabel }).selectOption('headlines');
  await gen.getByRole('button', { name: text.generate, exact: true }).click();
  const copy = gen.locator('[data-job]').last();
  await expect(copy).toHaveAttribute('data-status', 'succeeded');
  await expect(copy.getByLabel(text.resultLabel('Headlines and taglines'))).toContainText(
    'Beat the flood',
  );
  expect(mock.copyBodies[0]).toMatchObject({ copyKindId: 'headlines' });
  await copy.getByRole('button', { name: text.useAsReference }).click();
  await expect(page.getByText(GENERATION_TOAST_TEXT.addedToBoard).first()).toBeVisible();
  await expect(
    panel(page, 'referenceBoard').getByRole('checkbox', {
      name: REFERENCE_BOARD_TEXT.select('New Headlines and taglines'),
    }),
  ).toBeChecked();
});
