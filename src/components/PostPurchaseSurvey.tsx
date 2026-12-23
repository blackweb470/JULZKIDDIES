"use client";

import React, { useState } from "react";
import { CheckCircle2 } from "lucide-react";

const SOURCES = [
  "Instagram Reel / Ad",
  "Facebook Ad / Page",
  "WhatsApp / Friend Referral",
  "Google Search",
  "Returning Parent",
];

export function PostPurchaseSurvey({ orderRef }: { orderRef: string }) {
  const [selected, setSelected] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !orderRef) return;
    setSaving(true);
    try {
      const res = await fetch("/api/store/survey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_ref: orderRef,
          survey_source: selected,
          survey_note: note.trim(),
        }),
      });
      if (res.ok) setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  if (saved) {
    return (
      <div className="border border-stone-200 bg-[#faf8f5] p-4 text-left flex items-center gap-2 text-xs text-stone-700">
        <CheckCircle2 className="h-4 w-4 text-stone-900 shrink-0" />
        Thank you! Your feedback helps Julz Kiddies serve parents even better.
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="border border-stone-200 bg-[#faf8f5] p-4 text-left space-y-3"
    >
      <div>
        <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-stone-500">
          Quick 1-Question Survey
        </p>
        <p className="text-xs font-semibold text-stone-900 mt-0.5">
          How did you first hear about Julz Kiddies?
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {SOURCES.map((src) => (
          <button
            key={src}
            type="button"
            onClick={() => setSelected(src)}
            className={`px-2.5 py-1.5 text-[11px] border cursor-pointer transition-colors ${
              selected === src
                ? "bg-stone-900 text-white border-stone-900"
                : "bg-white text-stone-700 border-stone-300 hover:border-stone-900"
            }`}
          >
            {src}
          </button>
        ))}
      </div>
      {selected && (
        <div className="flex gap-2">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional: what convinced you to buy today?"
            className="flex-1 border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900 outline-none focus:border-stone-900"
          />
          <button
            type="submit"
            disabled={saving}
            className="bg-stone-900 text-white px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.06em] cursor-pointer disabled:opacity-50"
          >
            {saving ? "Saving..." : "Submit"}
          </button>
        </div>
      )}
    </form>
  );
}
