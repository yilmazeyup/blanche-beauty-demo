import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

/**
 * Android only (modules/save-picture). An iPhone's share sheet has "Save Image" to keep a picture; Android's has nothing
 * like it, so there the app puts it among the photos itself, which takes no permission from Android 10 (29) on.
 */
const gallery = requireOptionalNativeModule<{ save(file: string, name: string): Promise<boolean> }>('SavePicture');

/** Whether savePicture works on this phone; otherwise the share sheet is the way to keep a picture. */
export const canSavePicture = gallery !== null && Number(Platform.Version) >= 29;

/** The picture (a data: address, JPEG) as a file in the app's temporary folder, over the one before. */
async function write(data: string): Promise<string> {
  const file = new File(Paths.cache, 'blanche-look.jpeg');
  file.create({ overwrite: true });
  await file.write(data.slice(data.indexOf(',') + 1), { encoding: 'base64' });
  return file.uri;
}

/** Keeps the picture among the phone's photos, in the album Blanche. */
export async function savePicture(data: string, title: string): Promise<void> {
  if (!gallery) throw new Error('No gallery here');
  await gallery.save(await write(data), `Blanche ${title}.jpg`);
}

/**
 * Hands the picture to the phone's own share sheet, where she sends it to a friend (or, on an iPhone, keeps it). Nothing
 * goes anywhere until she picks something there. In the browser: picture.web.ts.
 */
export async function sharePicture(data: string, title: string): Promise<void> {
  await Sharing.shareAsync(await write(data), { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: title });
}
