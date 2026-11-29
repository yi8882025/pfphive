import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { getPrivateStorage } from "./apparel";

function local() {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.ANIME_LOCAL_STORAGE === "true"
  );
}
function safePath(key: string) {
  if (
    !/^anime\/[a-zA-Z0-9-]+\/(input|output)\/[a-zA-Z0-9-]+\.(jpg|png)$/.test(
      key,
    )
  )
    throw new Error("invalid_file");
  return resolve(process.cwd(), "work/private", key);
}
export async function putAnimeFile(
  key: string,
  body: Buffer,
  contentType: string,
) {
  safePath(key);
  if (local()) {
    const path = safePath(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body, { mode: 0o600 });
    return;
  }
  const { storage, bucket } = await getPrivateStorage();
  const result = await storage.uploadFile({ key, body, bucket, contentType });
  if (!result.success) throw new Error("storage_failed");
}
export async function readAnimeFile(key: string) {
  safePath(key);
  if (local()) return readFile(safePath(key));
  const { storage, bucket } = await getPrivateStorage();
  const result = await storage.getObject({ key, bucket });
  if (!result.ok) throw new Error("file_not_found");
  return Buffer.from(await result.arrayBuffer());
}
export async function animeInputUrl(key: string) {
  safePath(key);
  if (local())
    return `data:image/jpeg;base64,${(await readAnimeFile(key)).toString("base64")}`;
  const { storage, bucket } = await getPrivateStorage();
  return storage.getSignedUrl({ key, bucket, expiresIn: 3600 });
}
