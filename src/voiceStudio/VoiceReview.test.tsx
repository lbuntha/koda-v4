import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { StudioLine } from './lines';

vi.mock('../library/clips', async (orig) => ({
  ...(await orig<object>()),
  clipUrl: async (id: string) => `blob:${id}`,
}));

const line = (
  text: string,
  status: StudioLine['status'],
  extra: Partial<StudioLine> = {},
): StudioLine => ({
  text,
  base: `English for ${text}`,
  source: 'skill',
  status,
  changed: false,
  grade: 1,
  saved:
    status === 'missing'
      ? undefined
      : {
          text,
          base: '',
          clipId: text.length.toString().repeat(64).slice(0, 64),
          status,
        },
  ...extra,
});

const LINES = [
  line('មួយ', 'draft'),
  line('ពីរពីរ', 'draft'),
  line('បីបីបី', 'approved'),
  line('បួន', 'missing'),
];

const handlers = () => ({
  onPlay: vi.fn(),
  onStop: vi.fn(),
  onApprove: vi.fn(),
  onUnapprove: vi.fn(),
  onGenerate: vi.fn(),
  onRecord: vi.fn(),
  onUpload: vi.fn(),
  onClose: vi.fn(),
});

const setup = async (lines = LINES) => {
  const { VoiceReview } = await import('./VoiceReview');
  const h = handlers();
  const props = {
    lang: 'km',
    dir: 'ltr' as const,
    busy: {},
    errors: {},
    recording: null,
    playing: '',
    ...h,
  };
  const view = render(<VoiceReview lines={lines} {...props} />);
  const rerender = (next: StudioLine[], extra: Record<string, unknown> = {}) =>
    view.rerender(<VoiceReview lines={next} {...props} {...extra} />);
  return { h, rerender };
};

afterEach(cleanup);

describe('VoiceReview', () => {
  it('starts on the drafts, one line at a time, and plays each as it comes up', async () => {
    const { h } = await setup();
    expect(
      screen
        .getByRole('tab', { name: 'Drafts 2' })
        .getAttribute('aria-selected'),
    ).toBe('true');
    expect(screen.getByText('មួយ')).toBeTruthy();
    expect(screen.getByText('English for មួយ')).toBeTruthy();
    expect(screen.getByText('1 of 2')).toBeTruthy();
    await vi.waitFor(() =>
      expect(h.onPlay).toHaveBeenCalledWith(
        'saved:មួយ',
        expect.stringMatching(/^blob:/),
      ),
    );
  });

  it('approves with Enter and moves on once the save lands', async () => {
    const { h, rerender } = await setup();
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(h.onApprove).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'មួយ' }),
    );
    // Not yet saved: stays put.
    expect(screen.getByText('មួយ')).toBeTruthy();
    rerender([line('មួយ', 'approved'), ...LINES.slice(1)]);
    expect(await screen.findByText('ពីរពីរ')).toBeTruthy();
    expect(screen.getByText('2 of 2')).toBeTruthy();
  });

  it('stays on a line whose save failed, showing why', async () => {
    const { rerender } = await setup();
    fireEvent.click(screen.getByRole('button', { name: /Approve/ }));
    rerender(LINES, { errors: { មួយ: 'No connection.' } });
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('មួយ')).toBeTruthy();
  });

  it('skips, goes back, remakes, records and closes from the keyboard', async () => {
    const { h } = await setup();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText('ពីរពីរ')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByText('មួយ')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'r' });
    expect(h.onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'មួយ' }),
    );
    fireEvent.keyDown(window, { key: 'm' });
    expect(h.onRecord).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'មួយ' }),
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(h.onClose).toHaveBeenCalled();
  });

  it('ignores keys typed into a field', async () => {
    const { h } = await setup();
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.keyDown(input, { key: 'r' });
    expect(h.onApprove).not.toHaveBeenCalled();
    expect(h.onGenerate).not.toHaveBeenCalled();
    input.remove();
  });

  it('can review approved lines too, with Unapprove and Next', async () => {
    const { h } = await setup();
    fireEvent.click(screen.getByRole('tab', { name: 'Approved 1' }));
    expect(await screen.findByText('បីបីបី')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Unapprove/ }));
    expect(h.onUnapprove).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'បីបីបី' }),
    );
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(await screen.findByText('All done')).toBeTruthy();
  });

  it('says when a set is finished, and when it is empty', async () => {
    await setup([line('មួយ', 'approved')]);
    expect(
      screen
        .getByRole('tab', { name: 'All recorded 1' })
        .getAttribute('aria-selected'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: 'Drafts 0' }));
    expect(await screen.findByText('Nothing to review here')).toBeTruthy();
  });
});
