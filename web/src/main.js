import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';

const $ = id => document.getElementById(id);
let sourceFile = null, sourceUrl = null, outputUrls = [], engine = null;
let working = false, cancelRequested = false, currentStage = 'Ready';
let currentPartIndex = 0, currentPartCount = 1;
const MAX_BYTES = 180 * 1024 * 1024;

const setStatus = (message, percent) => {
  $('status').textContent = message;
  if (percent !== undefined) $('bar').style.width = Math.max(0, Math.min(100, percent)) + '%';
};
const formatSize = n => n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(1) + ' MB';

function cleanupOutput() {
  outputUrls.forEach(item => URL.revokeObjectURL(item.url));
  outputUrls = [];
  $('result').classList.remove('show');
  $('resultList').replaceChildren();
}
function clearSource() {
  sourceFile = null;
  if (sourceUrl) URL.revokeObjectURL(sourceUrl);
  sourceUrl = null;
  $('file').value = '';
  $('fileMeta').classList.remove('show');
  $('previewWrap').innerHTML = '<div class="preview-placeholder">Your selected video preview will appear here.</div>';
  $('start').disabled = true;
  cleanupOutput();
  setStatus('Ready when you are. Choose a video to begin.', 0);
}
function acceptFile(file) {
  if (!file) return;
  if (!file.type.startsWith('video/')) {
    setStatus('Please choose a supported video file.', 0);
    return;
  }
  if (file.size > MAX_BYTES) {
    setStatus('This file is over 180 MB. Choose a smaller clip for browser editing.', 0);
    return;
  }
  clearSource();
  sourceFile = file;
  sourceUrl = URL.createObjectURL(file);
  $('thumb').src = sourceUrl;
  $('fileName').textContent = file.name;
  $('fileSize').textContent = formatSize(file.size);
  $('fileMeta').classList.add('show');
  const v = document.createElement('video');
  v.className = 'preview';
  v.src = sourceUrl;
  v.controls = true;
  v.playsInline = true;
  v.preload = 'metadata';
  $('previewWrap').replaceChildren(v);
  $('start').disabled = false;
  setStatus('Video ready. Choose the part duration and create.', 0);
}
$('choose').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', e => acceptFile(e.target.files[0]));
$('remove').addEventListener('click', clearSource);
const drop = $('drop');
['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => {
  e.preventDefault();
  drop.classList.add('drag');
}));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => {
  e.preventDefault();
  drop.classList.remove('drag');
}));
drop.addEventListener('drop', e => acceptFile(e.dataTransfer.files[0]));

async function loadEngine() {
  if (engine) return engine;
  currentStage = 'Loading video engine';
  setStatus('Loading the video engine… keep internet connected.', 2);
  const sources = [
    'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm',
    'https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm'
  ];
  let lastError = null;
  for (const base of sources) {
    const ff = new FFmpeg();
    ff.on('progress', ({ progress }) => {
      if (!working) return;
      const overall = 8 + Math.max(0, Math.min(1, progress)) * 88;
      setStatus('Rendering all parts in one pass…', overall);
    });
    ff.on('log', ({ message }) => {
      if (message && /error/i.test(message)) console.warn('[FFmpeg]', message);
    });
    try {
      const coreURL = await toBlobURL(base + '/ffmpeg-core.js', 'text/javascript');
      const wasmURL = await toBlobURL(base + '/ffmpeg-core.wasm', 'application/wasm');
      await ff.load({ coreURL, wasmURL });
      engine = ff;
      return ff;
    } catch (error) {
      lastError = error;
      console.warn('FFmpeg CDN failed:', base, error);
      try { ff.terminate(); } catch {}
    }
  }
  throw new Error('Video engine could not load from either CDN. Check internet connection. Details: ' + (lastError?.message || String(lastError || 'unknown load error')));
}
function selected(name) {
  return document.querySelector('input[name="' + name + '"]:checked').value;
}
function makeFilter() {
  const format = selected('format');
  const style = selected('style');
  const h = Number($('resolution').value);
  let w, oh;
  if (format === 'portrait') {
    oh = h === 1080 ? 1920 : 1280;
    w = Math.round(oh * 9 / 16);
  } else if (format === 'square') {
    oh = h;
    w = h;
  } else {
    oh = h;
    w = Math.round(h * 16 / 9);
  }
  let vf = 'scale=' + w + ':' + oh + ':force_original_aspect_ratio=increase,crop=' + w + ':' + oh + ',setsar=1,fps=30';
  if (style === 'cinematic') vf += ',eq=contrast=1.12:saturation=0.92:brightness=-0.015';
  if (style === 'vibrant') vf += ',eq=contrast=1.08:saturation=1.28:brightness=0.01';
  if (style === 'natural') vf += ',eq=contrast=1.03:saturation=1.04';
  return { vf, w, oh };
}
function getVideoDuration() {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.onloadedmetadata = () => {
      const duration = video.duration;
      video.removeAttribute('src');
      video.load();
      if (!Number.isFinite(duration) || duration <= 0) reject(new Error('Could not read the video duration.'));
      else resolve(duration);
    };
    video.onerror = () => reject(new Error('Could not read video metadata. Try an MP4 video.'));
    video.src = sourceUrl;
  });
}
function getPartDuration() {
  const raw = Number($('partDuration').value);
  if (!Number.isFinite(raw) || raw <= 0) throw new Error('Enter a valid part duration greater than zero.');
  return raw * ($('durationUnit').value === 'minutes' ? 60 : 1);
}
function addOutputCard(item) {
  const card = document.createElement('div');
  card.className = 'output-item';
  const details = document.createElement('div');
  details.className = 'output-details';
  const title = document.createElement('strong');
  title.textContent = item.name;
  const meta = document.createElement('span');
  meta.textContent = formatSize(item.size);
  details.append(title, meta);
  const link = document.createElement('a');
  link.className = 'download-link';
  link.href = item.url;
  link.download = item.name;
  link.textContent = 'Download';
  card.append(details, link);
  $('resultList').append(card);
}
async function runEdit() {
  if (!sourceFile || working) return;
  working = true;
  cancelRequested = false;
  currentStage = 'Starting';
  $('start').disabled = true;
  $('cancel').disabled = false;
  $('result').classList.remove('show');
  $('resultList').replaceChildren();
  $('bar').style.width = '0%';
  let ff = null;
  let input = null;
  try {
    if (selected('splitMode') !== 'continuous') {
      throw new Error('AI smart splitting will be added in a later phase. Continuous splitting is available now.');
    }
    const duration = await getVideoDuration();
    const partDuration = getPartDuration();
    currentPartCount = Math.ceil(duration / partDuration);
    currentPartIndex = 0;
    if (currentPartCount > 100) throw new Error('This setting creates more than 100 parts. Increase the part duration.');
    ff = await loadEngine();
    if (cancelRequested) throw new Error('Export cancelled.');
    currentStage = 'Preparing video file';
    setStatus('Preparing your video…', 5);
    input = 'source_' + Date.now() + '.mp4';
    const bytes = new Uint8Array(await sourceFile.arrayBuffer());
    currentStage = 'Copying video into editor memory';
    await ff.writeFile(input, bytes);
    if (cancelRequested) throw new Error('Export cancelled.');
    const { vf } = makeFilter();
    const keepAudio = $('sound').value !== 'mute';
    const baseName = (sourceFile.name.replace(/\.[^.]+$/, '') || 'video').replace(/[^a-z0-9_-]/gi, '_');
    cleanupOutput();

    // Encode once, then split the single encoded stream at forced keyframes.
    // This avoids decoding and encoding the entire source once for every part.
    currentStage = 'Encoding video once and creating parts';
    setStatus('Rendering all parts in one pass…', 8);
    const segmentPattern = 'part_%03d.mp4';
    const args = ['-i', input, '-vf', vf, '-map', '0:v:0',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24',
      '-threads', '1', '-filter_threads', '1', '-pix_fmt', 'yuv420p',
      '-force_key_frames', 'expr:gte(t,n_forced*' + partDuration.toFixed(6) + ')',
      '-sc_threshold', '0'];
    if (keepAudio) args.push('-map', '0:a?', '-c:a', 'aac', '-b:a', '128k');
    else args.push('-an');
    args.push('-f', 'segment', '-segment_time', partDuration.toFixed(6),
      '-reset_timestamps', '1', '-segment_format', 'mp4', segmentPattern);

    const code = await ff.exec(args);
    if (cancelRequested) throw new Error('Export cancelled.');
    if (code !== 0) throw new Error('Video encoding failed. Try 720p or a shorter clip.');

    const entries = await ff.listDir('/');
    const partFiles = entries
      .filter(entry => !entry.isDir && /^part_\\d{3}\\.mp4$/.test(entry.name))
      .map(entry => entry.name)
      .sort();
    if (!partFiles.length) throw new Error('No output parts were created.');
    if (partFiles.length !== currentPartCount) {
      throw new Error('Expected ' + currentPartCount + ' parts, but FFmpeg created ' + partFiles.length + '. Please retry with a different part duration.');
    }

    for (let index = 0; index < partFiles.length; index++) {
      if (cancelRequested) throw new Error('Export cancelled.');
      currentPartIndex = index;
      currentStage = 'Preparing download ' + (index + 1) + ' of ' + partFiles.length;
      const data = await ff.readFile(partFiles[index]);
      const blob = new Blob([data], { type: 'video/mp4' });
      const item = {
        name: baseName + '_Part_' + String(index + 1).padStart(2, '0') + '.mp4',
        size: blob.size,
        url: URL.createObjectURL(blob)
      };
      outputUrls.push(item);
      addOutputCard(item);
      await ff.deleteFile(partFiles[index]);
      setStatus('Preparing part ' + (index + 1) + ' of ' + partFiles.length + '…', 8 + ((index + 1) / partFiles.length) * 88);
    }
    currentStage = 'Finalizing downloads';
    $('resultInfo').textContent = outputUrls.length + ' part(s) exported · ' + $('resolution').value + 'p · ' + duration.toFixed(1) + ' seconds total';
    $('result').classList.add('show');
    setStatus('All parts are ready to download.', 100);
  } catch (err) {
    console.error('Video export failed at stage:', currentStage, err);
    const detail = err?.message || err?.toString?.() || String(err) || 'Unknown error';
    setStatus('Failed during ' + currentStage + ': ' + detail.slice(0, 220), 0);
    if (outputUrls.length) {
      $('resultInfo').textContent = outputUrls.length + ' part(s) completed before the error.';
      $('result').classList.add('show');
    }
  } finally {
    if (ff && input) {
      try { await ff.deleteFile(input); } catch {}
    }
    working = false;
    $('start').disabled = !sourceFile;
    $('cancel').disabled = true;
  }
}
$('start').addEventListener('click', runEdit);
$('cancel').addEventListener('click', () => {
  if (!working) return;
  cancelRequested = true;
  setStatus('Cancelling…');
  if (engine) {
    try { engine.terminate(); } catch {}
    engine = null;
  }
  working = false;
  $('start').disabled = !sourceFile;
  $('cancel').disabled = true;
});
window.addEventListener('beforeunload', () => {
  if (sourceUrl) URL.revokeObjectURL(sourceUrl);
  outputUrls.forEach(item => URL.revokeObjectURL(item.url));
});
