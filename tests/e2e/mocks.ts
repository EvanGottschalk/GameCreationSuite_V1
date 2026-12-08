import type { Page, Route } from '@playwright/test';
import { PNG } from './helpers';

// fal.ai is mocked at the browser's network layer, so tests cost nothing and don't need a key.
// The real routes are covered by unit tests with a fake provider.

export const MOCK_JOB_ID = '123e4567-e89b-42d3-a456-426614174000';

export interface GenerationMock {
  bodies: Record<string, unknown>[];
  /** Status checks answered so far. */
  checks: number;
  failNext?: string;
}

/** Mocks the provider status and generate routes. Results reuse the first attached image. */
export async function mockGeneration(page: Page): Promise<GenerationMock> {
  const mock: GenerationMock = { bodies: [], checks: 0 };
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
        jobId: MOCK_JOB_ID,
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
