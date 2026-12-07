import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import BatchPromoteClient from "./BatchPromoteClient";

export default async function BatchPromotePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.Role !== "ADMIN") {
    redirect(
      user.Role === "MENTOR" ? "/mentor/dashboard" : "/student/dashboard",
    );
  }

  return <BatchPromoteClient />;
}
