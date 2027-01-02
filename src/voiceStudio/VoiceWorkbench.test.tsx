import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { SavedLine } from './lines';

const INTRO_KM = 'រាប់ជាជួរ! ប៉ះរបស់នីមួយៗតាមលំដាប់ ដើម្បីរកចំនួនសរុប។';

let rows: SavedLine[] = [];
let commonRows: SavedLine[] = [];
const api = vi.hoisted(() => ({
  savedLines: vi.fn(),
  saveLine: vi.fn(),
  removeLine: vi.fn(),
  uploadRecording: vi.fn(),
  geminiLine: vi.fn(),
  latestVoiceJob: vi.fn(),
  startVoiceJob: vi.fn(),
  voiceJob: vi.fn(),
  cancelVoiceJob: vi.fn(),
  resumeVoiceJob: vi.fn(),
  refreshDevice: vi.fn(),
  voiceSummary: vi.fn(),
}));

const job = (extra: Record<string, unknown> = {}) => ({
  id: 'j1',
  skill: 'counting',
  lang: 'km',
  voice: 'lila',
  autoApprove: false,
  status: 'running',
  message: '',
  total: 10,
  made: 0,
  skipped: 0,
  failed: 0,
  errors: [],
  cancelRequested: false,
  createdAt: 'now',
  updatedAt: 'now',
  finishedAt: null,
  ...extra,
});

const rights = vi.hoisted(() => ({ word: true }));
const wording = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../lib/sync', async (orig) => ({
  ...(await orig<object>()),
  usePermissions: () => ({ can: (p: string) => p !== 'wording:write' || rights.word }),
  accessToken: async () => 'token',
  request: wording.request,
}));
vi.mock('./api', async (orig) => ({ ...(await orig<object>()), ...api }));
vi.mock('../library/clips', async (orig) => ({
  ...(await orig<object>()),
  clipUrl: async (id: string) => `blob:${id}`,
}));

beforeEach(async () => {
  vi.clearAllMocks();
  localStorage.clear();
  (await import('./prefs')).resetVoicePrefs();
  localStorage.setItem(
    'koda_voice_studio_v1',
    JSON.stringify({
      skillId: 'counting',
      lang: 'km',
      voice: 'lila',
      autoApprove: false,
    }),
  );
  rows = [];
  commonRows = [];
  rights.word = true;
  wording.request.mockReset().mockResolvedValue({});
  api.savedLines.mockImplementation(async (id: string) =>
    id === 'common' ? commonRows : rows,
  );
  api.saveLine.mockImplementation(
    async (_s: string, _l: string, line: SavedLine) => ({
      ...line,
      updatedAt: 'now',
    }),
  );
  api.removeLine.mockResolvedValue(undefined);
  api.uploadRecording.mockResolvedValue('c'.repeat(64));
  api.geminiLine.mockResolvedValue(new Blob(['wav'], { type: 'audio/wav' }));
  api.latestVoiceJob.mockResolvedValue(null);
  api.voiceSummary.mockResolvedValue({ lang: 'km', skills: {} });
  vi.stubGlobal(
    'Audio',
    class {
      play = vi.fn(async () => undefined);
      pause = vi.fn();
      addEventListener = vi.fn();
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// The overview starts loading every skill and does not wait. Let those loads
// land before the file ends, or one still in flight when the environment is
// torn down fails the run ("Cannot load … after the environment was torn down").
afterAll(async () => {
  const { SKILLS, loadSkill } = await import('../skills/registry');
  await Promise.allSettled(SKILLS.map((s) => loadSkill(s.manifest.id)));
});

const open = async (skillId = 'counting') => {
  const { VoiceWorkbench } = await import('./VoiceWorkbench');
  render(<VoiceWorkbench skillId={skillId} />);
  await screen.findByText(INTRO_KM, {}, { timeout: 10_000 });
};
/** Choose a line, and work on it in the panel beside the list. */
const rowOf = (text: string) => {
  const list = screen
    .getAllByText(text)
    .map((el) => el.closest('li button') as HTMLElement | null)
    .find(Boolean)!;
  if (!list.getAttribute('aria-current')) fireEvent.click(list);
  return screen.getByRole('region', { name: 'The line you chose' });
};
const openSettings = () =>
  fireEvent.click(screen.getByRole('button', { name: /^Voice: / }));
const closeSettings = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
const makeMissing = async () => {
  const button = screen.getByRole('button', { name: /missing with Gemini/ });
  await waitFor(() => expect(button).toHaveProperty('disabled', false), {
    timeout: 20_000,
  });
  fireEvent.click(button);
  fireEvent.click(screen.getByRole('button', { name: 'Make them' }));
};

describe('VoiceWorkbench', () => {
  it("lists Counting's Khmer lines beside their English, all missing at first", async () => {
    await open();
    const row = within(rowOf(INTRO_KM));
    expect(
      row.getByText(
        'Count in a row! Touch each item in order to find the total.',
      ),
    ).toBeTruthy();
    expect(row.getByText('To record')).toBeTruthy();
    expect(screen.getByRole('tab', { name: /^To record \d+/ })).toBeTruthy();
  });

  it('uses a selected Koda Voice reader and style for a Khmer draft without calling Gemini', async () => {
    await open();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (url === '/api/library/voices') return Response.json({
        voices: [{ id: 'other', name: 'Other', group: 'ready' }, { id: 'reader', name: 'Reader_kh', group: 'saved' }],
        styles: [{ id: 'neutral', name: 'Natural', nameKm: 'ធម្មជាតិ' }, { id: 'calm', name: 'Calm', nameKm: 'ស្ងប់' }],
      });
      if (url === '/api/library/voice/vox') return new Response('clip', { headers: { 'Content-Type': 'audio/wav' } });
      throw new Error(String(url));
    });
    try {
      openSettings();
      fireEvent.click(screen.getByRole('button', { name: 'Koda Voice' }));
      await screen.findByRole('combobox', { name: 'Style' });
      const picker = await screen.findByRole('combobox', { name: /Voice actor/ });
      expect(picker).toHaveProperty('value', 'other');
      fireEvent.change(picker, { target: { value: 'reader' } });
      fireEvent.change(screen.getByRole('combobox', { name: 'Style' }), { target: { value: 'calm' } });
      closeSettings();
      fireEvent.click(within(rowOf(INTRO_KM)).getByRole('button', { name: 'Make with Koda Voice' }));
      await waitFor(() => expect(api.saveLine).toHaveBeenCalledWith(
        'counting', 'km', expect.objectContaining({ text: INTRO_KM, status: 'draft' }),
      ));
      const call = fetchMock.mock.calls.find(([url]) => url === '/api/library/voice/vox');
      expect(JSON.parse(String(call?.[1]?.body))).toEqual({ text: INTRO_KM, voiceId: 'reader', style: 'calm' });
      expect(api.geminiLine).not.toHaveBeenCalled();
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('makes a line with Gemini as a draft, then approves it', async () => {
    await open();
    fireEvent.click(
      within(rowOf(INTRO_KM)).getByRole('button', { name: /Gemini/ }),
    );
    await waitFor(() =>
      expect(within(rowOf(INTRO_KM)).getByText('To approve')).toBeTruthy(),
    );
    expect(api.geminiLine).toHaveBeenCalledWith(INTRO_KM, 'km', 'lila');
    expect(api.saveLine).toHaveBeenLastCalledWith(
      'counting',
      'km',
      expect.objectContaining({ text: INTRO_KM, status: 'draft' }),
    );

    fireEvent.click(
      within(rowOf(INTRO_KM)).getByRole('button', { name: 'Approve and go to next' }),
    );
    await waitFor(() =>
      expect(within(rowOf(INTRO_KM)).getByText('Ready')).toBeTruthy(),
    );
    expect(api.saveLine).toHaveBeenLastCalledWith(
      'counting',
      'km',
      expect.objectContaining({ status: 'approved' }),
    );
  });

  it('re-records an approved line and removes one', async () => {
    rows = [
      { text: INTRO_KM, base: '', clipId: 'a'.repeat(64), status: 'approved' },
    ];
    await open();
    const row = within(rowOf(INTRO_KM));
    expect(row.getByRole('button', { name: /Re-record/ })).toBeTruthy();
    fireEvent.click(row.getByRole('button', { name: /Gemini again/ }));
    await waitFor(() =>
      expect(within(rowOf(INTRO_KM)).getByText('To approve')).toBeTruthy(),
    );

    fireEvent.click(
      within(rowOf(INTRO_KM)).getByRole('button', { name: 'Remove' }),
    );
    await waitFor(() =>
      expect(within(rowOf(INTRO_KM)).getByText('To record')).toBeTruthy(),
    );
    expect(api.removeLine).toHaveBeenCalledWith('counting', 'km', INTRO_KM);
  });

  it('approves straight away when the switch is on', async () => {
    localStorage.setItem(
      'koda_voice_studio_v1',
      JSON.stringify({
        skillId: 'counting',
        lang: 'km',
        voice: 'zara',
        autoApprove: true,
      }),
    );
    await open();
    fireEvent.click(
      within(rowOf(INTRO_KM)).getByRole('button', { name: /Gemini/ }),
    );
    await waitFor(() =>
      expect(within(rowOf(INTRO_KM)).getByText('Ready')).toBeTruthy(),
    );
    expect(api.geminiLine).toHaveBeenCalledWith(INTRO_KM, 'km', 'zara');
  });

  it('offers a line heard while playing, and drops it from the heard list once recorded', async () => {
    localStorage.setItem(
      'koda_heard_lines_v1',
      JSON.stringify({ 'counting|km': ['ប្រយោគដែលឮ'] }),
    );
    await open();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search Khmer or English lines' }), {
      target: { value: 'ប្រយោគដែលឮ' },
    });
    const row = within(rowOf('ប្រយោគដែលឮ'));
    expect(row.getByText('Heard while playing')).toBeTruthy();
    expect(row.getByText('No English line')).toBeTruthy();
    fireEvent.click(row.getByRole('button', { name: /Gemini/ }));
    await waitFor(() =>
      expect(
        JSON.parse(localStorage.getItem('koda_heard_lines_v1')!)['counting|km'],
      ).toEqual([]),
    );
  });

  it("shows a line's error instead of failing the page", async () => {
    api.geminiLine.mockRejectedValueOnce(new Error('Gemini is busy'));
    await open();
    fireEvent.click(
      within(rowOf(INTRO_KM)).getByRole('button', { name: /Gemini/ }),
    );
    expect(await within(rowOf(INTRO_KM)).findByRole('alert')).toHaveProperty(
      'textContent',
      'Gemini is busy',
    );
  });

  it('opens the shared voice under Common (all skills)', async () => {
    const { VoiceStudioPage } = await import('./VoiceStudioPage');
    api.voiceSummary?.mockResolvedValue({ lang: 'km', skills: {} });
    render(<VoiceStudioPage />);
    fireEvent.click(screen.getByRole('tab', { name: /^Common sounds/ }));
    expect(await screen.findByText('ពូកែណាស់!')).toBeTruthy();
    expect(within(rowOf('ពូកែណាស់!')).getByText('Great job!')).toBeTruthy();
    expect(within(rowOf('ពូកែណាស់!')).getByText('Praise')).toBeTruthy();
    expect(api.savedLines).toHaveBeenCalledWith('common', 'km');
  });

  it('records in Khmer and in English, and a skill that teaches English in English only', async () => {
    const { VoiceWorkbench } = await import('./VoiceWorkbench');
    const { unmount } = render(<VoiceWorkbench skillId="common" />);
    fireEvent.change(await screen.findByLabelText('Language'), {
      target: { value: 'en' },
    });
    expect((await screen.findAllByText('Up the stairs')).length).toBeTruthy();
    expect(api.savedLines).toHaveBeenLastCalledWith('common', 'en');
    unmount();
    render(<VoiceWorkbench skillId="counting" />);
    await waitFor(() =>
      expect(api.savedLines).toHaveBeenLastCalledWith('counting', 'en'),
    );
    expect(screen.getByRole('option', { name: /Khmer/ })).toBeTruthy();
    cleanup();
    localStorage.setItem('koda_voice_studio_v1', JSON.stringify({ lang: 'km' }));
    (await import('./prefs')).resetVoicePrefs();
    render(<VoiceWorkbench skillId="prek-words" />);
    await waitFor(() =>
      expect(api.savedLines).toHaveBeenLastCalledWith('prek-words', 'en'),
    );
    expect(screen.queryByRole('option', { name: /Khmer/ })).toBeNull();
  });

  it('keeps a voice actor for each language', async () => {
    const { VoiceWorkbench } = await import('./VoiceWorkbench');
    render(<VoiceWorkbench skillId="counting" />);
    const pick = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    await screen.findByLabelText('Language');
    openSettings();
    await screen.findByLabelText('Voice actor');
    pick('Voice actor', 'zara');
    pick('Language', 'en');
    pick('Voice actor', 'milo');
    pick('Language', 'km');
    expect(screen.getByLabelText('Voice actor')).toHaveProperty('value', 'zara');
    pick('Language', 'en');
    expect(screen.getByLabelText('Voice actor')).toHaveProperty('value', 'milo');
  });

  it('makes every missing line in one request to the server, then watches it fill in', async () => {
    await open();
    const button = screen.getByRole('button', { name: /missing with Gemini/ });
    await waitFor(() => expect(button).toHaveProperty('disabled', false), {
      timeout: 20_000,
    });
    const missing = Number(button.textContent!.match(/\d+/)![0]);
    api.startVoiceJob.mockResolvedValue(job({ total: missing }));
    api.voiceJob.mockResolvedValue(job({ total: missing, made: 1 }));
    await makeMissing();

    await waitFor(() => expect(api.startVoiceJob).toHaveBeenCalledTimes(1));
    const sent = api.startVoiceJob.mock.calls[0][0];
    expect(sent).toMatchObject({
      skill: 'counting',
      lang: 'km',
      voice: 'lila',
      autoApprove: false,
    });
    expect(sent.lines).toHaveLength(missing);
    expect(sent.lines).toContainEqual(
      expect.objectContaining({
        text: INTRO_KM,
        base: 'Count in a row! Touch each item in order to find the total.',
      }),
    );
    expect(api.geminiLine).not.toHaveBeenCalled();

    expect(
      await screen.findByText(`Making voices on the server — 0 of ${missing}`),
    ).toBeTruthy();
    expect(screen.getByText(/You can close this page/)).toBeTruthy();
    // The button is off while the run goes, so it cannot be started twice.
    expect(
      (
        screen.getByRole('button', {
          name: /missing with Gemini/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    // The server made a line: the page reads the rows again.
    rows = [
      { text: INTRO_KM, base: '', clipId: 'c'.repeat(64), status: 'draft' },
    ];
    const reads = api.savedLines.mock.calls.length;
    await waitFor(
      () => expect(api.savedLines.mock.calls.length).toBeGreaterThan(reads),
      { timeout: 6000 },
    );
    await waitFor(() =>
      expect(within(rowOf(INTRO_KM)).getByText('To approve')).toBeTruthy(),
    );
  }, 20_000);

  it('shows a run already going instead of starting a second', async () => {
    await open();
    const err = Object.assign(
      new Error('A run for this skill and language is already going.'),
      { status: 409, code: 'job_running' },
    );
    api.startVoiceJob.mockRejectedValue(err);
    api.latestVoiceJob.mockResolvedValue(job({ made: 4 }));
    await makeMissing();
    expect(
      await screen.findByText('Making voices on the server — 4 of 10'),
    ).toBeTruthy();
    expect(screen.getByText(/already going/)).toBeTruthy();
  });

  it('picks up an interrupted run and resumes it', async () => {
    api.latestVoiceJob.mockResolvedValue(
      job({
        status: 'interrupted',
        made: 6,
        message: 'The server stopped during this run. Resume to make the rest.',
      }),
    );
    api.resumeVoiceJob.mockResolvedValue(job({ made: 6 }));
    await open();
    expect(await screen.findByText('Interrupted — 6 made')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await waitFor(() => expect(api.resumeVoiceJob).toHaveBeenCalledWith('j1'));
    expect(
      await screen.findByText('Making voices on the server — 6 of 10'),
    ).toBeTruthy();
  });

  it('cancels a running run, and lists the lines that failed', async () => {
    api.latestVoiceJob.mockResolvedValue(
      job({
        made: 2,
        failed: 1,
        errors: [{ text: 'មួយ', message: 'Gemini refused this line' }],
      }),
    );
    api.cancelVoiceJob.mockResolvedValue(
      job({ made: 2, failed: 1, cancelRequested: true }),
    );
    await open();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(api.cancelVoiceJob).toHaveBeenCalledWith('j1'));
    expect(
      await screen.findByRole('button', { name: 'Stopping…' }),
    ).toBeTruthy();
  });

  it('voices only the younger grades unless asked for all', async () => {
    localStorage.setItem(
      'koda_voice_studio_v1',
      JSON.stringify({
        lang: 'km',
        voice: 'lila',
        autoApprove: false,
        upToGrade: 3,
      }),
    );
    (await import('./prefs')).resetVoicePrefs();
    const { VoiceWorkbench } = await import('./VoiceWorkbench');
    render(<VoiceWorkbench skillId="fractions" />);
    expect(
      await screen.findByText(
        /only students in Grade 4 and up hear are hidden/,
        {},
        { timeout: 10_000 },
      ),
    ).toBeTruthy();
    const few = Number(
      screen
        .getByRole('tab', { name: /^All \d+/ })
        .textContent!.match(/\d+/)![0],
    );
    openSettings();
    fireEvent.change(screen.getByRole('combobox', { name: 'Make voice for' }), {
      target: { value: '12' },
    });
    await waitFor(() => {
      const all = Number(
        screen
          .getByRole('tab', { name: /^All \d+/ })
          .textContent!.match(/\d+/)![0],
      );
      expect(all).toBeGreaterThan(few);
    });
    expect(screen.queryByText(/are hidden/)).toBeNull();
  }, 20_000);
});

describe('correcting the words', () => {
  const NEW = 'រាប់តាមជួរ! ប៉ះរបស់ម្ដងមួយ។';
  const box = () => within(rowOf(INTRO_KM)).getByRole('textbox', { name: 'Words' });

  it('saves the words, asks for a new recording of them, and takes both back on Undo', async () => {
    rows = [
      {
        text: INTRO_KM,
        base: 'Count in a row! Touch each item in order to find the total.',
        clipId: 'a'.repeat(64),
        status: 'approved',
      },
    ];
    await open();
    const line = () =>
      within(screen.getByRole('region', { name: 'The line you chose' }));
    fireEvent.change(box(), { target: { value: NEW } });
    expect(line().getByRole('button', { name: 'Re-record' })).toHaveProperty(
      'disabled',
      true,
    );
    fireEvent.click(line().getByRole('button', { name: 'Save words' }));
    expect(await line().findByText('Words changed')).toBeTruthy();
    const [path, sent] = wording.request.mock.calls[0];
    expect(path).toMatch(/^\/translations\/km\/skills\.counting\./);
    expect(sent).toMatchObject({ method: 'PUT', body: { text: NEW } });
    expect(line().getByText(/old recording says the old words/)).toBeTruthy();
    expect(line().getByRole('textbox')).toHaveProperty('value', NEW);

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(line().getByText('Ready')).toBeTruthy());
    expect(line().getByRole('textbox')).toHaveProperty('value', INTRO_KM);
  }, 30_000);

  it('replaces the old recording once the new words are recorded', async () => {
    rows = [
      {
        text: 'ពាក្យចាស់',
        base: 'Count in a row! Touch each item in order to find the total.',
        clipId: 'a'.repeat(64),
        status: 'approved',
      },
    ];
    await open();
    const line = within(rowOf(INTRO_KM));
    expect(line.getByText('Words changed')).toBeTruthy();
    fireEvent.click(line.getByRole('button', { name: 'Make with Gemini' }));
    await waitFor(() =>
      expect(api.removeLine).toHaveBeenCalledWith('counting', 'km', 'ពាក្យចាស់'),
    );
  });

  it('is for the owner and Admins: anyone else reads the words and records', async () => {
    rights.word = false;
    await open();
    const line = within(rowOf(INTRO_KM));
    expect(line.queryByRole('textbox')).toBeNull();
    expect(line.getByText(/Only the Koda owner and Admins/)).toBeTruthy();
    expect(line.getByRole('button', { name: 'Record' })).toHaveProperty(
      'disabled',
      false,
    );
  });
});

it('keeps a sentence many skills say as one common sound', async () => {
  const { VoiceWorkbench } = await import('./VoiceWorkbench');
  render(<VoiceWorkbench skillId="grade1-math" />);
  await screen.findAllByText('ដល់វេនអ្នកហើយ!', {}, { timeout: 10_000 });
  await waitFor(
    () =>
      expect(
        within(rowOf('ដល់វេនអ្នកហើយ!')).getByText(/Math Builders · Grade 2/),
      ).toBeTruthy(),
    { timeout: 20_000 },
  );
  fireEvent.click(
    within(rowOf('ដល់វេនអ្នកហើយ!')).getByRole('button', {
      name: 'Make with Gemini',
    }),
  );
  await waitFor(() =>
    expect(api.saveLine).toHaveBeenCalledWith(
      'common',
      'km',
      expect.objectContaining({ text: 'ដល់វេនអ្នកហើយ!' }),
    ),
  );
}, 40_000);

it('opens only art prompts in the recording tab and switches to English', async () => {
  const { VoiceStudioPage } = await import('./VoiceStudioPage');
  const { translate } = await import('../lib/i18n');
  api.voiceSummary.mockResolvedValue({ lang: 'km', skills: {} });
  render(<VoiceStudioPage />);
  fireEvent.click(screen.getByRole('tab', { name: /Art studio/i }));
  expect(await screen.findByText(translate('artFlow.sayRound', undefined, 'km'))).toBeTruthy();
  expect(screen.queryByText('ពូកែណាស់!')).toBeNull();
  fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'en' } });
  await waitFor(() => expect(api.savedLines).toHaveBeenLastCalledWith('common', 'en'));
  expect((await screen.findAllByText('Draw a round shape.')).length).toBeTruthy();
  expect(screen.queryByText('Up the stairs')).toBeNull();
});
