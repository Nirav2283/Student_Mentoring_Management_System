import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SuperAdminActivationEmailRedirect({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const { order } = await searchParams;
  if (order) {
    redirect(`/super-admin/emails?audience=ACTIVATION_ORDER&order=${encodeURIComponent(order)}`);
  }
  redirect("/super-admin/emails?audience=ACTIVATION_ORDER");
}
