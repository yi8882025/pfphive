import { readAnimeFile } from "@/shared/services/anime-storage";
import { PERMISSIONS } from "@/core/rbac";
import { findAITaskById } from "@/shared/models/ai_task";
import { getSignUser } from "@/shared/models/user";
import { hasPermission, hasRole } from "@/shared/services/rbac";
import {
  inputKeyPrefix,
  outputKeyFor,
  parseTaskOptions,
  signPrivateUrl,
} from "@/shared/services/apparel";

export const dynamic = "force-dynamic";

// Never accept a storage key or an arbitrary URL from the browser.
export async function GET(req: Request) {
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  };
  const error = (status: number) => new Response(null, { status, headers });
  const user = await getSignUser();
  if (!user) return error(401);
  if (
    !(await hasPermission(user.id, PERMISSIONS.AITASKS_READ)) ||
    !(await hasRole(user.id, "super_admin"))
  )
    return error(403);
  const params = new URL(req.url).searchParams;
  const id = params.get("id");
  const image = params.get("image");
  if (!id || !image) return error(400);
  const task = await findAITaskById(id);
  if (task && !task.deletedAt && task.scene === "anime-avatar") {
    if (image !== "output" || task.status !== "success") return error(404);
    try {
      const bytes = await readAnimeFile(
        `anime/${task.userId}/output/${task.id}.png`,
      );
      console.info("admin_task_image_view", {
        viewerId: user.id,
        taskId: task.id,
        image,
      });
      return new Response(new Uint8Array(bytes), {
        headers: { ...headers, "Content-Type": "image/png" },
      });
    } catch {
      return error(404);
    }
  }
  if (
    !task ||
    task.deletedAt ||
    ![
      "apparel-ghost",
      "apparel-flatlay",
      "apparel-recolor",
      "apparel-onmodel",
    ].includes(task.scene)
  )
    return error(404);
  const options = parseTaskOptions(task.options);
  if (!options) return error(404);
  let key: string | undefined;
  if (image === "input") key = options.inputKey;
  else if (image === "output" && task.status === "success")
    key = options.outputKey;
  else if (/^reference-[0-2]$/.test(image))
    key = options.references?.[Number(image.slice(-1))]?.key;
  if (typeof key !== "string") return error(404);
  const prefix = inputKeyPrefix(task.userId);
  const valid =
    image === "output"
      ? ["jpg", "png"].some(
          (ext) => key === outputKeyFor(task.userId, task.id, ext),
        )
      : (key.startsWith(prefix) &&
          /^[0-9a-f-]+\.jpg$/i.test(key.slice(prefix.length))) ||
        (key.startsWith(`apparel/${task.userId}/output/`) &&
          /^[0-9a-z_-]+\.(jpg|png)$/i.test(
            key.slice(`apparel/${task.userId}/output/`.length),
          ));
  if (!valid) return error(404);
  try {
    const upstream = await fetch(await signPrivateUrl(key, 60), {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!upstream.ok) return error(404);
    const type = upstream.headers.get("content-type")?.split(";")[0];
    if (!type || !["image/jpeg", "image/png", "image/webp"].includes(type))
      return error(404);
    console.info("admin_task_image_view", {
      viewerId: user.id,
      taskId: task.id,
      image,
    });
    // Stream pixels only; storage URLs and signed credentials stay on the server.
    return new Response(upstream.body, {
      headers: { ...headers, "Content-Type": type },
    });
  } catch {
    return error(503);
  }
}
