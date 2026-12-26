/** Only the Android app keeps a picture by itself (picture.ts); in the browser sharePicture does it. */
export const canSavePicture = false;

export async function savePicture(): Promise<void> {}

/** In the browser: the phone's share sheet where there is one, otherwise the picture is saved as a file. */
export async function sharePicture(data: string, title: string): Promise<void> {
  const blob = await fetch(data).then((r) => r.blob());
  const file = new File([blob], 'blanche-look.jpg', { type: 'image/jpeg' });
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
