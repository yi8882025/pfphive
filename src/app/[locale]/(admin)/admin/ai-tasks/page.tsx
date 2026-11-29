import { getTranslations, setRequestLocale } from "next-intl/server";
import { PERMISSIONS, requirePermission } from "@/core/rbac";
import { getAITasks } from "@/shared/models/ai_task";
import { Main } from "@/shared/blocks/dashboard";
import { ANIME_SCENE } from "@/config/anime";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePermission({
    code: PERMISSIONS.AITASKS_READ,
    redirectUrl: "/admin/no-permission",
    locale,
  });
  const t = await getTranslations("anime");
  const tasks = (await getAITasks({ limit: 100, getUser: true })).filter(
    (x) => x.scene === ANIME_SCENE && !x.deletedAt,
  );
  return (
    <Main>
      <h1 className="mb-6 text-2xl font-semibold">
        PFPHive · {t("studio")}
      </h1>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tasks.map((task) => (
          <article key={task.id} className="rounded-xl border p-4">
            {task.status === "success" && (
              <img
                className="mb-3 aspect-square w-full rounded-lg object-contain"
                src={`/api/admin/task-image?id=${task.id}&image=output`}
                alt=""
              />
            )}
            <p className="break-all text-sm">
              {task.user?.email || task.userId}
            </p>
            <p className="my-2">
              {task.status} · {task.costCredits}
            </p>
            <p className="break-all text-xs text-muted-foreground">{task.id}</p>
            <p className="text-xs text-muted-foreground">
              {new Date(task.createdAt).toLocaleString(locale)}
            </p>
          </article>
        ))}
      </div>
    </Main>
  );
}
