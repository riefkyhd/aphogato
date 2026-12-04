import type { SupabaseClient } from "@supabase/supabase-js";
import type { Client } from "@/lib/types";

export async function findClientByName(
  supabase: SupabaseClient,
  name: string
): Promise<Client | null> {
  const trimmed = name.trim();
  const normalized = trimmed.toLowerCase();
  if (!normalized) return null;

  const escaped = trimmed.replace(/[%_\\]/g, "\\$&");
  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .ilike("name", escaped);
  if (error) throw error;

  return (
    (data as Client[] | null)?.find(
      (row) => row.name.trim().toLowerCase() === normalized
    ) ?? null
  );
}
