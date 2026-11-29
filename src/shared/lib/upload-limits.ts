import sharp from 'sharp';

export const PUBLIC_UPLOAD_MAX_FILES = 5;
export const PUBLIC_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
export const PUBLIC_UPLOAD_MAX_TOTAL_BYTES = 20 * 1024 * 1024;

function withinUploadLimits(files: FormDataEntryValue[]): boolean {
  return (
    files.length > 0 &&
    files.length <= PUBLIC_UPLOAD_MAX_FILES &&
    files.every(
      (file) =>
        file instanceof File &&
        file.size > 0 &&
        file.size <= PUBLIC_UPLOAD_MAX_BYTES
    ) &&
    files.reduce((sum, file) => sum + (file as File).size, 0) <=
      PUBLIC_UPLOAD_MAX_TOTAL_BYTES
  );
}

function rasterExtension(body: Buffer) {
  if (
    body.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
    body.subarray(-12).equals(Buffer.from('0000000049454e44ae426082', 'hex'))
  )
    return 'png';
  if (
    body.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) &&
    body.lastIndexOf(Buffer.from('ffd9', 'hex')) > 2
  )
    return 'jpg';
  if (
    body.length >= 12 &&
    body.toString('latin1', 0, 4) === 'RIFF' &&
    body.toString('latin1', 8, 12) === 'WEBP' &&
    body.readUInt32LE(4) === body.length - 8
  )
    return 'webp';
  return null;
}

export async function validatePublicUploads(files: FormDataEntryValue[]) {
  if (!withinUploadLimits(files)) return null;
  const uploads = [];
  for (const file of files as File[]) {
    const body = Buffer.from(await file.arrayBuffer());
    const ext = rasterExtension(body);
    if (!ext) return null;
    try {
      // Force pixel decoding: a plausible header alone can survive metadata().
      const image = sharp(body, {
        failOn: 'warning',
        limitInputPixels: 40_000_000,
        animated: true,
      });
      const format = ext === 'jpg' ? 'jpeg' : ext;
      if ((await image.metadata()).format !== format) return null;
      await image.resize(1, 1).raw().toBuffer();
      uploads.push({ body, ext, contentType: 'image/' + format, file });
    } catch {
      return null;
    }
  }
  return uploads;
}
