import { ContentColumn } from "@/components/layout/ContentColumn";
import { DashboardMain } from "@/components/layout/DashboardShell";
import { FeatureDisabled } from "@/components/FeatureDisabled";
import { NewProjectForm } from "@/app/dashboard/new/NewProjectForm";
import { FEATURES } from "@/lib/features";

export const dynamic = "force-dynamic";

export default function NewGalleryPage() {
  if (!FEATURES.newProject) {
    return <FeatureDisabled label="New project" />;
  }

  return (
    <DashboardMain>
      <ContentColumn size="md">
        <h1 className="text-xl sm:text-2xl font-light tracking-[0.05em] uppercase mb-6">
          New project
        </h1>
        <NewProjectForm />
      </ContentColumn>
    </DashboardMain>
  );
}
