const files = {
  open: 'cover-open.mp3',
  close: 'cover-close.mp3',
  thin: 'page-turn.mp3',
  thick: 'heavy-page.mp3',
};
const recordings = new Map();

export function playBookRecording(key, volume) {
  if (typeof Audio !== 'function' || !files[key]) return;
  try {
    let recording = recordings.get(key);
    if (!recording) {
      recording = new Audio('/audio/' + files[key]);
      recordings.set(key, recording);
    }
    recording.currentTime = 0;
    recording.volume = Math.min(1, Math.max(0, volume));
    recording.play().catch(() => {});
  } catch {}
}
