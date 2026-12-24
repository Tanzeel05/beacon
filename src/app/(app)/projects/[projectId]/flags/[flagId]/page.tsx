import { getFlagHeader, getFlagDetail } from "@/actions/flag.actions";
import { FlagDetailView } from "@/components/flags/flag-detail-view";

export default async function FlagPage({ params }: { params: Promise<{ flagId: string }> }) {
  const { flagId } = await params;
  const header = await getFlagHeader(flagId);
  const environmentId = header.environments[0].id;
  const initialDetail = await getFlagDetail(flagId, environmentId);

  return <FlagDetailView header={header} initialDetail={initialDetail} initialEnvironmentId={environmentId} />;
}
