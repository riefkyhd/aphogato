"use client";

import { useEffect, useState } from "react";
import { useUserPreferencesContext } from "@/components/preferences/UserPreferencesProvider";
import { FEATURES } from "@/lib/features";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { startRouteProgress } from "@/components/layout/RouteHeaderContext";
import { markProjectsStatusDirty } from "@/lib/projects/invalidateProjectsViews";
import { ClientNameInput } from "@/components/clients/ClientNameInput";
import { ServiceTagSelector } from "@/components/common/ServiceTagSelector";
import {
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_VALUES,
  type PaymentStatus,
} from "@/lib/calendar/serviceTags";
import { NewProjectCloudinaryField } from "@/components/cloudinary/NewProjectCloudinaryField";
import { NewProjectStorageField } from "@/components/imagekit/NewProjectStorageField";
import type { StorageProvider } from "@/lib/storage/provider";
import { Button } from "@/components/ui/Button";
import { FormActions } from "@/components/ui/FormActions";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { DEFAULT_MAX_PHOTO_SELECTION } from "@/lib/photoSelectionLimit";

type CreatePhase = "idle" | "creating" | "opening";

export function NewProjectForm() {
  const router = useRouter();
  const { preferences, loaded: prefsLoaded } = useUserPreferencesContext();
  const [name, setName] = useState("");
  const [clientName, setClientName] = useState("");
  const [services, setServices] = useState<string[]>(["photography"]);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("unpaid");
  const [maxSelection, setMaxSelection] = useState(
    String(DEFAULT_MAX_PHOTO_SELECTION)
  );
  const [maxSelectionInitialized, setMaxSelectionInitialized] = useState(false);
  const [cloudinaryAccount, setCloudinaryAccount] = useState("");
  const [storageProvider, setStorageProvider] =
    useState<StorageProvider>("cloudinary");
  const [gdriveFolderId, setGDriveFolderId] = useState("");
  const [faceSearchEnabled, setFaceSearchEnabled] = useState(false);
  const [phase, setPhase] = useState<CreatePhase>("idle");

  useEffect(() => {
    if (prefsLoaded && !maxSelectionInitialized) {
      setMaxSelection(String(preferences.defaultMaxPhotoSelection));
      setMaxSelectionInitialized(true);
    }
  }, [
    prefsLoaded,
    preferences.defaultMaxPhotoSelection,
    maxSelectionInitialized,
  ]);

  const busy = phase !== "idle";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPhase("creating");
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          client_name: clientName,
          services,
          payment_status: paymentStatus,
          max_photo_selection: Number(maxSelection),
          cloudinary_account: cloudinaryAccount || undefined,
          storage_provider: storageProvider,
          gdrive_folder_id: gdriveFolderId || undefined,
          face_search_enabled: FEATURES.faceSearch && faceSearchEnabled,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Failed to create project");
        setPhase("idle");
        return;
      }
      toast.success("Project created");
      setPhase("opening");
      markProjectsStatusDirty();
      startRouteProgress();
      router.push(`/dashboard/${json.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unknown error");
      setPhase("idle");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" aria-busy={busy}>
      <div>
        <Label htmlFor="name">Project name</Label>
        <Input
          id="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Wedding: Derio &amp; Salma"
        />
      </div>
      <ClientNameInput
        id="client"
        value={clientName}
        onChange={setClientName}
      />
      <div>
        <Label className="mb-1.5 block">Services</Label>
        <ServiceTagSelector
          value={services}
          onChange={setServices}
        />
      </div>
      <div>
        <Label htmlFor="payment-status">Initial payment status</Label>
        <select
          id="payment-status"
          className="input-dark w-full"
          value={paymentStatus}
          onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
        >
          {PAYMENT_STATUS_VALUES.map((val) => (
            <option key={val} value={val}>
              {PAYMENT_STATUS_LABELS[val]}
            </option>
          ))}
        </select>
      </div>
      <NewProjectStorageField
        value={storageProvider}
        onChange={setStorageProvider}
        gdriveFolderId={gdriveFolderId}
        onGDriveFolderChange={setGDriveFolderId}
      />
      {storageProvider === "cloudinary" ? (
        <NewProjectCloudinaryField
          value={cloudinaryAccount}
          onChange={setCloudinaryAccount}
        />
      ) : null}
      <div>
        <Label htmlFor="max-selection">Max photos client can select</Label>
        <Input
          id="max-selection"
          type="number"
          min={1}
          max={999}
          required
          value={maxSelection}
          onChange={(e) => setMaxSelection(e.target.value)}
        />
        <p className="mt-2 text-[12px] text-text-muted leading-relaxed">
          Each project has its own limit. You can change it later on the project
          page.
        </p>
      </div>
      {FEATURES.faceSearch ? (
      <div className="border border-border bg-bg-secondary p-4 sm:p-5">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-text-primary"
            checked={faceSearchEnabled}
            onChange={(e) => setFaceSearchEnabled(e.target.checked)}
          />
          <span>
            <span className="block text-[13px] text-text-primary">
              Enable face search for clients
            </span>
            <span className="mt-1 block text-[12px] text-text-muted leading-relaxed">
              Good for sports or team events. Clients can tap their face to see
              relevant photos.
            </span>
          </span>
        </label>
      </div>
      ) : null}
      <FormActions>
        <Button type="submit" loading={busy} disabled={busy}>
          {phase === "creating"
            ? "Creating…"
            : phase === "opening"
              ? "Opening project…"
              : "Create project"}
        </Button>
      </FormActions>
    </form>
  );
}
