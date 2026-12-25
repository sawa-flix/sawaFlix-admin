/**
 * Extracts N evenly-spaced JPEG thumbnail frames from a local video File,
 * entirely client-side (HTMLVideoElement + Canvas — no upload, no library).
 * Used to render a TikTok-style filmstrip under the reel trim slider.
 */
export async function generateFilmstrip(file: File, frameCount = 10): Promise<string[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.preload = 'auto';
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Could not read video metadata'));
    });

    const duration = video.duration;
    if (!isFinite(duration) || duration <= 0) {
      throw new Error('Video has no readable duration');
    }

    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 90;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas not supported');

    const frames: string[] = [];
    for (let i = 0; i < frameCount; i++) {
      // Avoid the very first/last frame, which are often black/blank.
      const t = (duration * (i + 0.5)) / frameCount;
      await new Promise<void>((resolve, reject) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked);
          resolve();
        };
        video.addEventListener('seeked', onSeeked);
        video.onerror = () => reject(new Error('Seek failed while building filmstrip'));
        video.currentTime = t;
      });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL('image/jpeg', 0.6));
    }

    return frames;
  } finally {
    URL.revokeObjectURL(url);
  }
}
