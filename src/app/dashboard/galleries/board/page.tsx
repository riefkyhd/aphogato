import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function GalleriesBoardRedirect() {
  redirect("/dashboard/galleries?view=pipeline");
}
