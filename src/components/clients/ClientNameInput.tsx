"use client";

import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import {
  fetchClientNamesCached,
  type ClientNameOption,
} from "@/lib/clients/clientNamesCache";

export function ClientNameInput({
  id = "client",
  label = "Client selection",
  value,
  onChange,
  placeholder = "Salma",
  required = false,
}: {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  const [clients, setClients] = useState<ClientNameOption[]>([]);
  const listId = `${id}-suggestions`;

  useEffect(() => {
    let cancelled = false;
    void fetchClientNamesCached().then((rows) => {
      if (!cancelled) {
        setClients(rows);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const suggestions = useMemo(() => clients.map((c) => c.name), [clients]);

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        list={listId}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
      />
      <datalist id={listId}>
        {suggestions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </div>
  );
}
