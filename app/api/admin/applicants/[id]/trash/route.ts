import { query } from "../../../../../../lib/admin/database";
import { administrator, privateJson, sameOrigin, smallJson } from "../../../../../../lib/admin/server";
import { UUID } from "../../../../../../lib/admin/model";

export const runtime = "nodejs";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return privateJson({ message: "Please use the administrator dashboard." }, 403);
  try {
    const user = await administrator();
    if (!user) return privateJson({ message: "Please sign in as the administrator." }, 401);
    const { id } = await params;
    if (!UUID.test(id)) return privateJson({ message: "Application not found." }, 404);
    let body;
    try { body = await smallJson(request); }
    catch { return privateJson({ message: "Invalid request." }, 400); }
    if (!body || body.confirm !== true || !["delete", "restore"].includes(body.action)) {
      return privateJson({ message: "Please confirm deleting or restoring this application." }, 400);
    }
    const { rows } = await query("select public.pewss_set_application_deleted($1,$2,$3) as result", [id, body.action === "delete", user.id]);
    if (rows[0]?.result === "missing") return privateJson({ message: "Application not found." }, 404);
    if (rows[0]?.result === "busy") return privateJson({ message: "This application has an unfinished decision email. Resolve its delivery before deleting it." }, 409);
    if (rows[0]?.result !== "ok") throw new Error("Unconfirmed change");
    return privateJson({ ok: true });
  } catch {
    return privateJson({ message: "The change could not be confirmed. Refresh the page before trying again." }, 503);
  }
}
