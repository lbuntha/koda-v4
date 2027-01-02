import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

const api = vi.hoisted(() => ({ voiceSummary: vi.fn() }));
vi.mock('./api', async (orig) => ({ ...(await orig<object>()), ...api }));

beforeEach(async () => {
  localStorage.clear();
  localStorage.setItem(
    'koda_voice_studio_v1',
    JSON.stringify({ lang: 'km', upToGrade: 3 }),
  );
  (await import('./prefs')).resetVoicePrefs();
});
afterEach(cleanup);

const rowFor = (name: string) =>
  screen
    .getAllByRole('row')
    .find((r) => within(r).queryByRole('button', { name }))!;

describe('VoiceOverview', () => {
  it("shows every skill's voice in one read: missing, to review, approved and its last run", async () => {
    api.voiceSummary.mockResolvedValue({
      lang: 'km',
      skills: {
        counting: {
          rows: [
            ['បី', 'approved'],
            ['ពីរ', 'draft'],
          ],
          job: { id: 'j', status: 'running', made: 2, total: 10 },
        },
      },
    });
    const onOpen = vi.fn();
    const { VoiceOverview } = await import('./VoiceOverview');
    const { loadAllLines } = await import('./shared');
    render(
      <VoiceOverview onOpen={onOpen} all={await loadAllLines('km')} query="" />,
    );

    const counting = within(
      await screen.findByRole('row', { name: /^Counting(?! Adventure)/ }, { timeout: 20_000 }),
    );
    expect(counting.getByText('Running 2/10')).toBeTruthy();
    expect(counting.getByText(/^1 of \d+$/)).toBeTruthy();
    expect(api.voiceSummary).toHaveBeenCalledWith('km');
    expect(screen.getByText('Common sounds')).toBeTruthy();
    expect(screen.getByText('Lines to approve')).toBeTruthy();

    fireEvent.click(
      within(rowFor('Counting')).getByRole('button', { name: 'Open' }),
    );
    expect(onOpen).toHaveBeenCalledWith('counting');
  }, 30_000);
});
