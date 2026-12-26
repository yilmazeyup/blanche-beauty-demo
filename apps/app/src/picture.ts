import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * Hands a picture (a data: address, JPEG) to the phone's own share sheet, where she saves it among her photos or sends
 * it to a friend. It is written to the app's temporary folder first, over the one before; nothing goes anywhere until
 * she picks something there. In the browser: picture.web.ts.
 */
export async function sharePicture(data: string, title: string): Promise<void> {
  const file = new File(Paths.cache, 'blanche-look.jpeg');
  file.create({ overwrite: true });
  await file.write(data.slice(data.indexOf(',') + 1), { encoding: 'base64' });
  await Sharing.shareAsync(file.uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: title });
}
