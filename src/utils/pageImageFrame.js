export const DEFAULT_PAGE_FRAME = { x: 0, y: 0, zoom: 1, rotation: 0 };

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function getPageImageLayout(width, height, imageWidth, imageHeight, frame) {
  const zoom = clamp(Number.isFinite(frame?.zoom) ? frame.zoom : 1, 1, 4);
  const rotation = clamp(Number.isFinite(frame?.rotation) ? frame.rotation : 0, -180, 180);
  const radians = rotation * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  // Measure the page in the image's rotated axes so every corner stays covered.
  const requiredWidth = Math.abs(cos) * width + Math.abs(sin) * height;
  const requiredHeight = Math.abs(sin) * width + Math.abs(cos) * height;
  const scale = zoom * Math.max(requiredWidth / imageWidth, requiredHeight / imageHeight);
  const drawWidth = imageWidth * scale;
  const drawHeight = imageHeight * scale;

  const dx = (Number.isFinite(frame?.x) ? frame.x : 0) * width;
  const dy = (Number.isFinite(frame?.y) ? frame.y : 0) * height;
  const maxX = Math.max(0, (drawWidth - requiredWidth) / 2);
  const maxY = Math.max(0, (drawHeight - requiredHeight) / 2);
  const localX = clamp(dx * cos + dy * sin, -maxX, maxX);
  const localY = clamp(-dx * sin + dy * cos, -maxY, maxY);
  const offsetX = localX * cos - localY * sin;
  const offsetY = localX * sin + localY * cos;

  return {
    drawWidth,
    drawHeight,
    centerX: width / 2 + offsetX,
    centerY: height / 2 + offsetY,
    radians,
    frame: { x: offsetX / width, y: offsetY / height, zoom, rotation },
  };
}
