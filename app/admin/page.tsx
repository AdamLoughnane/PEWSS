import Link from "next/link";
import {
  adminConfigured,
  administrator,
} from "../../lib/admin/server";
import { listApplicants } from "../../lib/admin/applications";
import { query } from "../../lib/admin/database";
import type { ApplicantSummary } from "../../lib/admin/model";
import { AdminLogin, PasskeySetup, SignOut } from "./login-form";
import styles from "./admin.module.css";
import { AdminNavigation } from "./admin-navigation";
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!adminConfigured()) return <AdminLogin configured={false} />;
  if (!(await administrator())) return <AdminLogin configured />;
  const params = await searchParams;
  const deleted = params.view === "deleted";
  const q =
    typeof params.q === "string"
      ? params.q
          .replace(/[^\p{L}\p{N}\s@.\-']/gu, "")
          .slice(0, 80)
          .trim()
      : "";
  const status =
    typeof params.status === "string" &&
    ["pending", "accepted", "rejected"].includes(params.status)
      ? params.status
      : "";
  const page = Math.min(
    10000,
    Math.max(1, Number.parseInt(String(params.page ?? "1")) || 1),
  );
  let applicants: ApplicantSummary[] = [];
  let count = 0;
  let counts: number[] = [];
  let failed = false;
  try {
    ({ applicants, count, counts } = await listApplicants(q, status, page, deleted));
  } catch { failed = true; }
  // Hidden until the passkey table exists in the database.
  let passkeys: number | null = null;
  try {
    passkeys = (await query<{ n: number }>("select count(*)::int as n from public.pewss_auth_passkey")).rows[0]?.n ?? 0;
  } catch { passkeys = null; }
  const pageUrl = (p: number) =>
    `/admin?${new URLSearchParams({ q, status, page: String(p), ...(deleted ? { view: "deleted" } : {}) })}`;
  return (
    <>
      <AdminNavigation current="applications" />
      <div className={styles.top}>
        <div>
          <p className={styles.subtitle}>PEWSS 2027 · (non)Self and Space</p>
          <h1 className={styles.title}>{deleted ? "Deleted applications" : "Applications"}</h1>
          <p className={styles.subtitle}>
            {deleted ? "Open an entry to restore it. Deleted entries are excluded from applicant totals." : "Review submissions and send each applicant your decision."}
          </p>
        </div>
        <div className={styles.actions}>
          <Link href={deleted ? "/admin" : "/admin?view=deleted"} className={styles.button}>{deleted ? "Back to applications" : "Deleted applications"}</Link>
          <Link href="/admin/import" className={styles.button}>
            Import earlier application
          </Link>
          {passkeys !== null && <PasskeySetup existing={passkeys} />}
          <SignOut />
        </div>
      </div>
      {params.changed === "deleted" && <p role="status" className={styles.notice}>Application moved to Deleted applications. You can restore it there. No email was sent.</p>}
      {failed ? (
        <p role="alert" className={styles.notice}>
          Applications could not be loaded. Please refresh the page. No
          decisions have been changed.
        </p>
      ) : (
        <>
          <div className={styles.stats}>
            {["All applicants", "Awaiting review", "Accepted", "Rejected"].map(
              (label, i) => (
                <div className={styles.stat} key={label}>
                  <strong>{counts[i] ?? 0}</strong>
                  <span>{label}</span>
                </div>
              ),
            )}
          </div>
          <form key={JSON.stringify([q, status, deleted])} className={styles.filters}>
            {deleted && <input type="hidden" name="view" value="deleted" />}
            <label>
              Search applicants
              <input
                name="q"
                defaultValue={q}
                placeholder="Name, email or institution"
              />
            </label>
            <label>
              Status
              <select name="status" defaultValue={status}>
                <option value="">All statuses</option>
                <option value="pending">Awaiting review</option>
                <option value="accepted">Accepted</option>
                <option value="rejected">Rejected</option>
              </select>
            </label>
            <button className={`${styles.button} ${styles.primary}`}>
              Search
            </button>
            <Link className={styles.button} href={deleted ? "/admin?view=deleted" : "/admin"}>
              Reset
            </Link>
          </form>
          {applicants.length ? (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Applicant</th>
                    <th>Institution / stage</th>
                    <th>Received</th>
                    <th>Status</th>
                    <th>
                      <span className="sr-only">Review</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {applicants.map((a, index) => (
                    <tr key={a.id}>
                      <td>
                        <div className={styles.applicantEntry}>
                          <span className={styles.applicantNumber}>
                            {String((page - 1) * 50 + index + 1).padStart(2, "0")}
                          </span>
                          <div>
                            <Link href={`/admin/${a.id}`}>{a.name}</Link>
                            <small>{a.email}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        {a.institution || "Not provided"}
                        <small>{a.career_stage}</small>
                      </td>
                      <td>
                        {new Date(a.created_at).toLocaleDateString("en-IE", {
                          timeZone: "Europe/Dublin",
                        })}
                      </td>
                      <td>
                        <span
                          className={`${styles.badge} ${styles[a.status] ?? ""}`}
                        >
                          {a.status === "pending"
                            ? "Awaiting review"
                            : a.status}
                        </span>
                      </td>
                      <td>
                        <Link href={`/admin/${a.id}`}>{deleted ? "View / restore →" : "Review →"}</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={styles.empty}>
              <h2>
                {q || status
                  ? "No matching applications"
                  : deleted ? "No deleted applications" : "No applications yet"}
              </h2>
              <p className={styles.subtitle}>
                {q || status
                  ? "Try another search or status."
                  : deleted ? "Entries you delete will appear here and can be restored." : "New submissions will appear here. Earlier emailed applications need to be imported."}
              </p>
            </div>
          )}
          <nav aria-label="Application pages" className={styles.pager}>
            {page > 1 ? (
              <Link href={pageUrl(page - 1)}>← Previous</Link>
            ) : (
              <span />
            )}
            <span>
              {count} applications · Page {page}
            </span>
            {page * 50 < (count) ? (
              <Link href={pageUrl(page + 1)}>Next →</Link>
            ) : (
              <span />
            )}
          </nav>
        </>
      )}
    </>
  );
}
