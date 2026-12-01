"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "../admin.module.css";

export function TrashForm({ id, name, deleted }: { id: string; name: string; deleted: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/applicants/${id}/trash`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: deleted ? "restore" : "delete", confirm: true }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.message || "The change could not be confirmed.");
      router.push(deleted ? `/admin/${id}` : "/admin?changed=deleted");
      router.refresh();
      setConfirming(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The change could not be confirmed. Refresh before trying again.");
    } finally { setBusy(false); }
  }
  return <section className={styles.panel}>
    <h2>{deleted ? "Restore application" : "Delete application"}</h2>
    <p className={styles.subtitle}>{deleted
      ? "Restore this entry to the applicants list with its original responses and decision."
      : "Move this entry out of the applicants list and totals. You can restore it from Deleted applications."} No email will be sent.</p>
    {confirming ? <>
      <p className={styles.notice}>{deleted ? "Restore" : "Delete"} the application from <strong>{name}</strong>?</p>
      <div className={styles.actions}>
        <button className={`${styles.button} ${deleted ? styles.primary : styles.danger}`} disabled={busy} onClick={submit}>{busy ? "Saving…" : deleted ? "Confirm restore" : "Confirm deletion"}</button>
        <button className={styles.button} disabled={busy} onClick={() => { setConfirming(false); setError(""); }}>Cancel</button>
      </div>
    </> : <button className={`${styles.button} ${deleted ? styles.primary : styles.danger}`} onClick={() => setConfirming(true)}>{deleted ? "Restore application" : "Delete application"}</button>}
    {error && <p role="alert" className={styles.notice}>{error}</p>}
  </section>;
}
