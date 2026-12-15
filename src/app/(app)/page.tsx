import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/session";

export default async function Dashboard() {
  const user = await requireUser();
  return <PageHeader kicker="Salut" title={user.name} />;
}
