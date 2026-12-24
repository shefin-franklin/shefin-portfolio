import { surface, toBlob } from '../studio/files';
export async function sample() {
  const image = new Image();
  image.src = '/image-studio-sample.svg';
  await image.decode();
  const canvas = surface(1200, 840);
  canvas.getContext('2d')!.drawImage(image, 0, 0);
  return new File([await toBlob(canvas)], 'Dusk on the lake.png', { type: 'image/png' });
}
