import { getTranslations } from "next-intl/server";
import { Empty } from "@/shared/blocks/common/empty";
import { FormCard } from "@/shared/blocks/form";
import { getUserInfo, updateUser } from "@/shared/models/user";
import { Form as FormType } from "@/shared/types/blocks/form";
export default async function ProfilePage() {
  const user = await getUserInfo();
  if (!user) return <Empty message="Please sign in" />;
  const t = await getTranslations("anime");
  const saved = t("profile_saved");
  const form: FormType = {
    fields: [
      {
        name: "email",
        title: t("profile_email"),
        type: "email",
        attributes: { disabled: true },
      },
      {
        name: "name",
        title: t("profile_name"),
        type: "text",
        attributes: { maxLength: 80, required: true },
      },
    ],
    data: user,
    submit: {
      handler: async (data: FormData) => {
        "use server";
        const current = await getUserInfo();
        if (!current) throw new Error("Please sign in");
        const name = String(data.get("name") || "").trim();
        if (!name || name.length > 80)
          throw new Error("Name must contain 1–80 characters");
        await updateUser(current.id, { name });
        return {
          status: "success",
          message: saved,
          redirect_url: "/settings/profile",
        };
      },
      button: { title: t("profile_save") },
    },
  };
  return (
    <div className="space-y-8">
      <FormCard
        title={t("profile_title")}
        description={t("profile_note")}
        form={form}
      />
    </div>
  );
}
