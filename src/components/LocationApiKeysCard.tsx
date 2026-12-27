"use client";

import React, { useState } from "react";
import { MapPin, Plus, Save, Trash2 } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";

export function LocationApiKeysCard() {
  const { settings, updateSettings, showToast } = useAdminState();
  const [saving, setSaving] = useState(false);
  const [draftKeys, setDraftKeys] = useState<string[] | null>(null);

  if (!settings) return null;

  const keys = draftKeys ?? settings.locationApiKeys ?? [];

  const updateKey = (idx: number, val: string) => {
    const next = [...keys];
    next[idx] = val;
    setDraftKeys(next);
  };

  const addKey = () => {
    setDraftKeys([...keys, ""]);
  };

  const removeKey = (idx: number) => {
    const next = keys.filter((_, i) => i !== idx);
    setDraftKeys(next);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleaned = keys.map((k) => k.trim()).filter(Boolean);
      await updateSettings({ locationApiKeys: cleaned });
      setDraftKeys(null);
      showToast("Location API keys saved");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save location keys"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="space-y-4 rounded-xl border border-[#E8E2D7] bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E2D7] pb-3">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-[#B88933]" />
          <div>
            <h2 className="font-serif text-xl font-semibold">
              Live Location Keys (Auto-Switch)
            </h2>
            <p className="text-[11px] text-neutral-500">
              Add one or more Google Maps keys for accurate customer addresses.
              If one key reaches its limit, the next key is used automatically.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={addKey}
          className="inline-flex items-center gap-1 rounded-lg border border-[#C5A059] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#8A6421] hover:bg-[#F4EFE6]"
        >
          <Plus className="h-3.5 w-3.5" /> Add Key
        </button>
      </div>

      {keys.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[#E8E2D7] bg-[#FAF8F4] p-4 text-xs text-neutral-500">
          No keys added yet. The free location service is currently used. Click{" "}
          <strong>+ Add Key</strong> to add your first key.
        </p>
      ) : (
        <div className="space-y-2.5">
          {keys.map((key, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="w-14 shrink-0 text-[11px] font-semibold uppercase text-neutral-500">
                Key {idx + 1}
              </span>
              <input
                type="password"
                value={key}
                onChange={(e) => updateKey(idx, e.target.value)}
                placeholder="Paste Google Maps Geocoding key"
                className="w-full rounded-lg border border-[#E8E2D7] px-3 py-2 font-mono text-xs outline-none focus:border-[#C5A059]"
              />
              <button
                type="button"
                onClick={() => removeKey(idx)}
                aria-label={`Remove key ${idx + 1}`}
                className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-end border-t border-[#E8E2D7] pt-3">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E0E10] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? "Saving..." : "Save Location Keys"}
        </button>
      </div>
    </form>
  );
}
