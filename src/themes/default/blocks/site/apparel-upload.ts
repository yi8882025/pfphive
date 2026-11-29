const UPLOAD_LONG_EDGE = 3072;
const UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
export async function prepareUpload(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: 'from-image',
    });
    const scale = Math.min(
      1,
      UPLOAD_LONG_EDGE / Math.max(bitmap.width, bitmap.height)
    );
    if (scale === 1 && file.size <= UPLOAD_MAX_BYTES) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    // transparent areas become white, as on the server
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    for (const quality of [0.92, 0.85, 0.75]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality)
      );
      if (blob && blob.size <= UPLOAD_MAX_BYTES) return blob;
    }
    return file;
  } catch {
    return file;
  }
}
