# /// script
# requires-python = ">=3.11,<3.13"
# dependencies = [
#   "kokoro==0.9.4", "torch==2.6.0", "numpy", "scipy", "pyloudnorm", "faster-whisper", "pip",
#   "en-core-web-sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl",
# ]
# ///
"""Renders src/story/lines.ts to public/voice/<id>.mp3, offline, and checks the result.

  uv run scripts/voice/render.py              render lines whose text, voice or treatment changed
  uv run scripts/voice/render.py --verify     also check every line: level, peaks, silences, pace, words (speech recogniser)
  uv run scripts/voice/render.py l07 hint     only ids that start with one of these
  uv run scripts/voice/render.py --force      render again even if nothing changed

Needs uv, node (npx) and ffmpeg. Models are cached by Hugging Face outside the repo. manifest.json remembers what was rendered.
"""
import argparse, hashlib, json, multiprocessing, os, re, subprocess, sys, warnings
from pathlib import Path
import numpy as np
from scipy.ndimage import minimum_filter1d
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly

warnings.filterwarnings('ignore')
ROOT = Path(__file__).resolve().parents[2]
OUT, MANIFEST, HEARD = ROOT / 'public/voice', Path(__file__).with_name('manifest.json'), ROOT / '.cache/voice-heard.json'
SR, VERSION = 24000, 1
TARGET_LUFS, PEAK_DB = -18.0, -1.5

# Stock voices of the speech model. A dict is a mix of stock voices.
VOICES = {
    'PLUMB': dict(mix={'bm_george': 0.6, 'bm_fable': 0.4}, speed=0.95),
    'SYSTEM': dict(mix={'bf_isabella': 1.0}, speed=0.92),
}
# once everything needed is cached, stay off the network
HUB = Path(os.environ.get('HF_HOME', Path.home() / '.cache/huggingface')) / 'hub'
KOKORO = 'models--hexgrad--Kokoro-82M/snapshots/*/'
if '--online' not in sys.argv and all(any(HUB.glob(g)) for g in [
        'models--Systran--faster-whisper-base.en/snapshots/*/model.bin', KOKORO + '*.pth', KOKORO + 'config.json',
        *(f'{KOKORO}voices/{v}.pt' for c in VOICES.values() for v in c['mix'])]):
    os.environ['HF_HUB_OFFLINE'] = '1'

# size: <1 makes the speaker slightly larger (pitch and formants together). plate: wet level, decay in s, damping in Hz.
# double: level of a detuned copy. drift: slow wander of the pitch in cents, and its rate in Hz.
# beat: extra seconds of pause before the last sentence, where the joke usually is.
TREATMENTS = {
    'act1':   dict(size=.985, low=120, high=8500, presence=2.5, plate=.06, decay=.35, damp=6500, double=.10, cents=6,  drift=0,  rate=.3,  beat=.10),
    'act2':   dict(size=.985, low=120, high=8000, presence=2.5, plate=.09, decay=.50, damp=5500, double=.12, cents=7,  drift=0,  rate=.3,  beat=.12),
    'act3':   dict(size=.975, low=105, high=7200, presence=2.0, plate=.13, decay=.85, damp=4200, double=.12, cents=8,  drift=5,  rate=.25, beat=.18),
    'act4':   dict(size=.97,  low=95,  high=8500, presence=1.5, plate=.10, decay=1.1, damp=5000, double=.15, cents=12, drift=18, rate=.33, beat=.22),
    'hand':   dict(size=.985, low=75,  high=11000, presence=1.0, plate=.02, decay=.2, damp=6000, double=0,   cents=0,  drift=0,  rate=.3,  beat=.25),
    'system': dict(size=1.0,  low=260, high=5500, presence=3.0, plate=.08, decay=.7,  damp=4000, double=.06, cents=5,  drift=0,  rate=.3,  beat=.15),
}
ACTS = {}  # chamber id -> act, from lines.ts


def treatment(line_id, speaker):
    if speaker == 'SYSTEM': return 'system'
    if m := re.match(r'(l\d+)_', line_id): return f'act{ACTS[m[1]]}'
    if m := re.match(r'ending_(\d+)', line_id): return 'hand' if int(m[1]) >= 10 else 'act4'
    if line_id.startswith(('gravity_', 'menu_after_')): return 'act4'
    return 'act1' if line_id.startswith(('menu_', 'rift_first')) else 'act2'


def spoken(line):
    s = line.get('say') or line['text']
    return s.replace('PLUMB', 'Plumb').replace('Dr.', 'Doctor')


# Pronunciations for the synthesiser, in Misaki notation. Down is the name of the job: always stressed.
SOUNDS = {'Down': 'dˈWn', 'Adair': 'ədˈɛː', 'weathervane': 'wˈɛðəvˌAn',
          'sentries': 'sˈɛnt ɹˌiz', 'sentry': 'sˈɛnt ɹˌi', 'asking': 'ˈɑːskɪŋ'}  # without the gap, sentries sound like centuries


def phonetic(text):
    for word, sound in SOUNDS.items():
        text = re.sub(rf'(?<!\[)\b{word}\b', f'[{word}](/{sound}/)', text)
    return text


def plain(text):
    """Text without pronunciation marks, for comparing with what the recogniser heard."""
    return re.sub(r'\[([^]]+)\]\(/[^)]*/\)', r'\1', text)


def load_script():
    js = "import('./src/story/lines.ts').then(m => console.log(JSON.stringify([(m.default ?? m).LINES ?? m.LINES, m.ACTS ?? m.default.ACTS])))"
    r = subprocess.run(['npx', 'tsx', '-e', js], cwd=ROOT, capture_output=True, text=True)
    if r.returncode: sys.exit(r.stderr)
    script, acts = json.loads(r.stdout)
    ACTS.update({chamber: act for act, chambers in acts.items() for chamber in chambers})
    return script


# ── synthesis ──────────────────────────────────────────────────────────────────────────────────────────────────────
class Speaker:
    def __init__(self):
        import torch
        from kokoro import KPipeline
        torch.set_num_threads(2)
        self.pipe = KPipeline(lang_code='b', repo_id='hexgrad/Kokoro-82M')
        self.voices = {n: sum(w * self.pipe.load_voice(v) for v, w in c['mix'].items()) for n, c in VOICES.items()}

    def __call__(self, text, speaker, size, beat):
        # resampling by `size` stretches time, so ask for a slightly faster reading first
        parts = list(self.pipe(phonetic(text), voice=self.voices[speaker], speed=VOICES[speaker]['speed'] / size))
        x = np.concatenate([p.audio.numpy() for p in parts]).astype(np.float64)
        if len(parts) == 1 and parts[0].tokens: x = self.pause(x, parts[0].tokens, beat)
        return x, ' '.join(p.phonemes for p in parts)

    @staticmethod
    def pause(x, tokens, seconds):
        """Lengthens the gap before the last sentence, at its quietest moment."""
        ends = [i for i, t in enumerate(tokens[:-1]) if t.text in '.?!' and tokens[i + 1].start_ts is not None]
        if not ends or not tokens[ends[-1]].start_ts: return x
        a, b = int(tokens[ends[-1]].start_ts * SR), int((tokens[ends[-1] + 1].start_ts + .05) * SR)
        w = SR // 100
        if b - a < 3 * w: return x
        energy = np.convolve(x[a:b] ** 2, np.ones(w) / w, 'valid')
        cut = a + int(np.argmin(energy)) + w // 2
        fade = np.linspace(1, 0, w // 2)
        left, right = x[:cut].copy(), x[cut:].copy()
        left[-len(fade):] *= fade; right[:len(fade)] *= fade[::-1]
        return np.concatenate([left, np.zeros(int(seconds * SR)), right])


# ── treatment ──────────────────────────────────────────────────────────────────────────────────────────────────────
def warp(x, ratio):
    """Reads x at a varying speed: ratio > 1 is higher and faster."""
    pos = np.cumsum(np.broadcast_to(ratio, (len(x) * 2,)))
    pos = pos[pos < len(x) - 1]
    return np.interp(pos, np.arange(len(x)), x)


def trim(x, floor_db=-42, pad=.03):
    w = SR // 100
    env = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, 'same'))
    loud = np.flatnonzero(env > env.max() * 10 ** (floor_db / 20))
    p = int(pad * SR)
    x = x[max(0, loud[0] - p):loud[-1] + 2 * p].copy()
    x[:p // 3] *= np.linspace(0, 1, p // 3); x[-p:] *= np.linspace(1, 0, p)
    return x


def plate(decay, damp, seed=7):
    rng = np.random.default_rng(seed)
    t = np.arange(int(decay * SR)) / SR
    ir = rng.standard_normal(len(t)) * 10 ** (-3 * t / decay)
    ir = sosfilt(butter(1, damp, 'low', fs=SR, output='sos'), ir)
    ir = sosfilt(butter(2, 250, 'high', fs=SR, output='sos'), ir)
    ir = np.concatenate([np.zeros(int(.012 * SR)), ir * np.minimum(1, t / .004)])
    return ir / np.sqrt(np.sum(ir ** 2))


def compress(x, threshold_db=-22, ratio=2.5):
    env = np.sqrt(sosfilt(butter(1, 12, 'low', fs=SR, output='sos'), x ** 2).clip(1e-10))
    over = np.maximum(0, 20 * np.log10(env) - threshold_db)
    return x * 10 ** (-over * (1 - 1 / ratio) / 20)


def treat(x, p, seed):
    # interpolation at 2x keeps the varispeed clean
    x2 = resample_poly(trim(x), 2, 1)
    t = np.arange(len(x2) * 2) / (2 * SR)
    phase = np.random.default_rng(seed).uniform(0, 6.28, 4)
    cents = p['drift'] * (np.sin(6.28 * p['rate'] * t + phase[0]) + .5 * np.sin(6.28 * p['rate'] * 2.3 * t + phase[1])) / 1.5
    dry = resample_poly(warp(x2, p['size'] * 2 ** (cents / 1200)), 1, 2)
    y = dry.copy()
    if p['double']:
        wander = p['cents'] * (1 + .6 * np.sin(6.28 * p['rate'] * 1.7 * t + phase[2]))
        # anchored so that the copy never strays more than a few milliseconds from the voice
        copy = resample_poly(warp(x2, p['size'] * 2 ** ((cents + wander * np.sin(6.28 * .9 * t + phase[3])) / 1200)), 1, 2)
        copy = np.concatenate([np.zeros(int(.011 * SR)), copy])[:len(y)]
        y[:len(copy)] += p['double'] * copy
    y = sosfilt(butter(2, p['low'], 'high', fs=SR, output='sos'), y)
    y = sosfilt(butter(2, p['high'], 'low', fs=SR, output='sos'), y)
    y += (10 ** (p['presence'] / 20) - 1) * sosfilt(butter(1, [1800, 3600], 'band', fs=SR, output='sos'), y)
    y = compress(y / np.abs(y).max() * .5)
    if p['plate']:
        tail = np.concatenate([y, np.zeros(int(min(p['decay'], .7) * .8 * SR))])
        wet = fftconvolve(tail, plate(p['decay'], p['damp']))[:len(tail)]
        y = tail + p['plate'] * 2.2 * wet
        n = int(.12 * SR); y[-n:] *= np.linspace(1, 0, n) ** 2
    return master(y)


def loudness(x):
    import pyloudnorm
    return pyloudnorm.Meter(SR).integrated_loudness(np.concatenate([x, np.zeros(max(0, SR - len(x)))]))


def master(x):
    ceiling = 10 ** (PEAK_DB / 20)
    for _ in range(6):
        x = x * 10 ** ((TARGET_LUFS - loudness(x)) / 20)
        # look-ahead limiter: smooth gain, no clipping
        need = np.minimum(1, ceiling / np.maximum(np.abs(x), 1e-9))
        n = SR // 200
        low = minimum_filter1d(need, 2 * n + 1, mode='constant', cval=1)
        x = x * np.minimum(low, np.convolve(np.pad(low, n // 2, mode='edge'), np.ones(n + 1) / (n + 1), 'valid')[:len(x)])
    return np.clip(x, -ceiling, ceiling)


def encode(x, path):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1',
                    '-c:a', 'libmp3lame', '-b:a', '72k', str(path)], input=x.astype('<f4').tobytes(), check=True)


def decode(path, sr=SR):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(sr), '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, '<f4')


# ── checks ─────────────────────────────────────────────────────────────────────────────────────────────────────────
NUMBERS = {'4018': 'four thousand and eighteen', '4000': 'four thousand', '900': 'nine hundred', '11': 'eleven', '41': 'forty one', '1': 'one', '4': 'four',
           '2': 'to', '406': 'four hundred and six', '1000th': 'thousandth'}
SAME = {'dr': 'doctor', 'plum': 'plumb', 'favor': 'favour', 'sympathize': 'sympathise', 'apologize': 'apologise', 'apologizes': 'apologises',
        'gray': 'grey', 'color': 'colour', 'unplum': 'unplumb', 'unplummed': 'unplumbed', 'millimeter': 'millimetre',
        # homophones
        'inc': 'ink', 'know': 'no', 'flaw': 'floor', 'flaws': 'floors', 'paws': 'pause', 'whos': 'whose', 'their': 'there', 'too': 'to', 'two': 'to', 'youre': 'your', 'traveling': 'travelling', 'center': 'centre'}


def words(s):
    s = re.sub(r'(?<=\d),(?=\d)', '', s.lower()).replace('-', ' ')
    s = re.sub(r"[^a-z0-9 ]", '', s.replace("'", ''))
    return ' '.join(SAME.get(w, NUMBERS.get(w, w)) for w in s.split()).split()


def differences(a, b):
    import difflib
    ops = difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes()
    return [f"{' '.join(a[i:j]) or '-'} > {' '.join(b[k:l]) or '-'}" for op, i, j, k, l in ops
            if op != 'equal' and ''.join(a[i:j]) != ''.join(b[k:l])]


def longest_silence(x):
    w = SR // 50
    env = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, 'same'))
    quiet = np.concatenate([[0], env < 10 ** (-45 / 20), [0]]).astype(int)
    edges = np.flatnonzero(np.diff(quiet))
    return max(((b - a) / SR for a, b in zip(edges[::2], edges[1::2])), default=0)


def listen(i):
    segments = ASR.transcribe(decode(OUT / f'{i}.mp3', 16000), beam_size=5, language='en', condition_on_previous_text=False)[0]
    return i, ' '.join(s.text for s in segments)


def load_asr(model):
    global ASR
    from faster_whisper import WhisperModel
    ASR = WhisperModel(model, compute_type='int8', cpu_threads=2)


def verify(script, ids, model, pool_size):
    problems, stats = 0, []
    for i in ids:
        if not (OUT / f'{i}.mp3').exists(): print(f'{i}: MISSING'); problems += 1
    ids = [i for i in ids if (OUT / f'{i}.mp3').exists()]
    # what was heard is remembered per file content, so a second check only listens to new recordings
    digest = {i: model + hashlib.sha256((OUT / f'{i}.mp3').read_bytes()).hexdigest()[:16] for i in ids}
    heard = json.loads(HEARD.read_text()) if HEARD.exists() else {}
    todo = [i for i in ids if digest[i] not in heard]
    if todo:
        print(f'listening to {len(todo)} lines', flush=True)
        with multiprocessing.get_context('spawn').Pool(min(pool_size, len(todo)), load_asr, (model,)) as pool:
            for n, (i, text) in enumerate(pool.imap_unordered(listen, todo), 1):
                heard[digest[i]] = text
                if n % 20 == 0 or n == len(todo):
                    HEARD.parent.mkdir(exist_ok=True); HEARD.write_text(json.dumps(heard)); print(f'  {n}/{len(todo)}', flush=True)
    for i in ids:
        x = decode(OUT / f'{i}.mp3')
        text = plain(spoken(script[i]))
        dur, lufs, peak, gap = len(x) / SR, loudness(x), 20 * np.log10(np.abs(x).max()), longest_silence(x)
        # pace over the spoken part; a long word takes longer than a short one
        pace = sum(c.isalpha() for c in text) / max(.1, dur)
        bad = []
        if abs(lufs - TARGET_LUFS) > 1: bad.append(f'level {lufs:.1f} LUFS')
        if peak > -.3: bad.append(f'peak {peak:.1f} dB')
        if gap > 1.1: bad.append(f'silence {gap:.2f} s')
        if len(words(text)) > 2 and not 7 < pace < 17: bad.append(f'pace {pace:.1f} letters/s')
        diff = differences(words(text), words(heard[digest[i]]))
        if diff: bad.append('heard: ' + '; '.join(diff))
        stats.append((dur, lufs, peak, gap, pace, len(diff)))
        if bad: problems += 1; print(f'{i}: ' + ' | '.join(bad), flush=True)
    a = np.array(stats)
    if len(a):
        print(f'\n{len(a)} lines, {a[:, 0].sum() / 60:.1f} min, {sum(p.stat().st_size for p in OUT.glob("*.mp3")) / 1e6:.1f} MB')
        for k, n in enumerate(['seconds', 'LUFS', 'peak dB', 'longest gap s', 'letters/s']):
            print(f'  {n:14} min {a[:, k].min():6.2f}  median {np.median(a[:, k]):6.2f}  max {a[:, k].max():6.2f}')
        print(f'  words exactly right in {int((a[:, 5] == 0).sum())} of {len(a)}; {problems} lines flagged')


def load_speaker():
    global SPEAKER
    SPEAKER = Speaker()


def render(job):
    i, s, p = job
    x, phonemes = SPEAKER(spoken(s), s['speaker'], p['size'], p['beat'])
    y = treat(x, p, int(hashlib.sha256(i.encode()).hexdigest()[:8], 16))
    encode(y, OUT / f'{i}.mp3')
    return i, len(y) / SR, phonemes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('ids', nargs='*'); ap.add_argument('--force', action='store_true')
    ap.add_argument('--verify', action='store_true'); ap.add_argument('--asr', default='base.en')
    ap.add_argument('--jobs', type=int, default=2); ap.add_argument('--online', action='store_true', help='look for newer models')
    args = ap.parse_args()
    script = load_script(); OUT.mkdir(parents=True, exist_ok=True)
    ids = [i for i in script if not args.ids or i.startswith(tuple(args.ids))]
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}

    def key(i):
        s = script[i]; t = TREATMENTS[treatment(i, s['speaker'])]
        return hashlib.sha256(json.dumps([VERSION, phonetic(spoken(s)), VOICES[s['speaker']], t], sort_keys=True).encode()).hexdigest()[:16]

    for f in OUT.glob('*.mp3'):
        if f.stem not in script: f.unlink(); print('removed', f.stem)
    manifest = {i: h for i, h in manifest.items() if i in script}
    todo = [i for i in ids if args.force or manifest.get(i) != key(i) or not (OUT / f'{i}.mp3').exists()]
    print(f'{len(todo)} of {len(ids)} lines to render')
    if todo:
        with multiprocessing.get_context('spawn').Pool(min(args.jobs, len(todo)), load_speaker) as pool:
            for n, (i, seconds, phonemes) in enumerate(pool.imap_unordered(render, [(i, script[i], TREATMENTS[treatment(i, script[i]['speaker'])]) for i in todo]), 1):
                manifest[i] = key(i)
                print(f'[{n}/{len(todo)}] {i} {seconds:.1f} s  {phonemes}', flush=True)
                if n % 20 == 0 or n == len(todo): MANIFEST.write_text(json.dumps(manifest, indent=1, sort_keys=True) + '\n')
    if args.verify: verify(script, ids, args.asr, args.jobs)


if __name__ == '__main__':
    main()
