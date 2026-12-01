import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import { PGlite } from "@electric-sql/pglite";
async function moduleUrl(path, replacements = {}) {
  let source = await readFile(new URL(path, import.meta.url), "utf8");
  for (const [before, after] of Object.entries(replacements))
    source = source.replaceAll(before, after);
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ES2022,
    },
  });
  return `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`;
}
const modelUrl = await moduleUrl("../lib/admin/model.ts");
const { isAdministrator, validDecision, decisionTemplate } = await import(
  modelUrl
);
const { deliverDecision } = await import(
  await moduleUrl("../lib/admin/delivery.ts", {
    '"./model"': JSON.stringify(modelUrl),
  })
);
const id = "42e5f0ce-3e6a-4c22-81ea-3923f2502ffb";
const lease = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const actor = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const decision = {
  id,
  sender: "PEWSS <applications@mail.pewss.org>",
  recipient: "applicant@example.com",
  subject: "A decision",
  body: "A personal message",
  outcome: "accepted",
};

test("only the confirmed organiser identity has administrator access", () => {
  const user = {
    id: actor,
    email: "adam.loughnane@ucc.ie",
    emailVerified: true,
  };
  assert.equal(isAdministrator(user, actor), true);
  for (const candidate of [
    null,
    { ...user, id: lease },
    { ...user, email: "attacker@example.com" },
    { ...user, emailVerified: false },
  ])
    assert.equal(isAdministrator(candidate, actor), false);
  assert.equal(isAdministrator(user, undefined), false);
});
test("decision input rejects header injection, invalid decisions and oversized messages", () => {
  assert.equal(validDecision({ ...decision }), true);
  for (const patch of [
    { subject: "Hello\r\nBcc: other@example.com" },
    { body: "" },
    { outcome: "waitlist" },
    { body: "x".repeat(10001) },
  ])
    assert.equal(validDecision({ ...decision, ...patch }), false);
  assert.match(decisionTemplate("Example", "accepted").body, /26–29 May 2027/);
});
test("saved recipient and immutable idempotency key are used for decisions", async () => {
  let finished = false;
  const result = await deliverDecision({
    apiKey: "test",
    claim: async () => ({ result: "claimed", decision }),
    send: async (url, options) => {
      assert.equal(url, "https://api.resend.com/emails");
      assert.equal(options.headers["Idempotency-Key"], `pewss-decision/${id}`);
      const payload = JSON.parse(options.body);
      assert.deepEqual(payload.to, ["applicant@example.com"]);
      assert.equal(payload.reply_to, "info@pewss.org");
      return Response.json({ id: "resend-test" });
    },
    finish: async (d, p) => {
      assert.equal(d, decision);
      assert.equal(p, "resend-test");
      finished = true;
    },
    uncertain: async () => assert.fail(),
  });
  assert.equal(result.ok, true);
  assert.equal(finished, true);
});
test("sent, busy and expired decisions do not send another email", async () => {
  for (const result of ["sent", "busy", "expired", "immutable", "missing"]) {
    await deliverDecision({
      apiKey: "test",
      claim: async () => ({ result }),
      send: async () => assert.fail(),
      finish: async () => assert.fail(),
      uncertain: async () => assert.fail(),
    });
  }
});
test("provider or persistence failures never claim a confirmed decision", async () => {
  for (const stage of ["send", "finish"]) {
    let uncertain = false;
    const result = await deliverDecision({
      apiKey: "test",
      claim: async () => ({ result: "claimed", decision }),
      send: async () => {
        if (stage === "send") throw new Error("private error");
        return Response.json({ id: "provider-id" });
      },
      finish: async () => {
        if (stage === "finish") throw new Error("private error");
      },
      uncertain: async () => {
        uncertain = true;
      },
    });
    assert.equal(result.status, 502);
    assert.equal(result.ok, undefined);
    assert.equal(uncertain, true);
    assert.ok(!result.message.includes("private error"));
  }
});
test("database blocks public access and serialises decisions with safe retry limits", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon; create role authenticated; create role pewss_app;",
    );
    await db.exec(
      await readFile(
        new URL(
          "../database/migrations/001_applications.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    for (const file of ["002_auth.sql", "003_access.sql", "004_passkey.sql", "005_application_trash.sql"]) {
      await db.exec(await readFile(new URL("../database/migrations/" + file, import.meta.url), "utf8"));
    }
    await db.query(
      "insert into public.pewss_applications(id,reference,name,email,career_stage,country,responses,payload_hash) values($1,'test-reference','Test','applicant@example.com','PhD student','Ireland','{}','hash')",
      [id],
    );
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await assert.rejects(db.query("select * from public.pewss_applications"));
      await assert.rejects(db.query("select * from public.pewss_decisions"));
      await assert.rejects(
        db.query("select public.pewss_auth_limit('test',60,1)"),
      );
      await assert.rejects(db.query("select * from public.pewss_auth_passkey"));
      await assert.rejects(db.query("select public.pewss_set_application_deleted($1,true,$2)", [id, actor]));
      await db.exec("reset role");
    }
    await db.exec("set role pewss_app");
    await assert.rejects(db.query("insert into public.pewss_auth_user(id,name,email,\"emailVerified\") values('other','Other','other@example.com',true)"));
    const passkeyRow = "insert into public.pewss_auth_passkey(id,\"publicKey\",\"userId\",\"credentialID\",counter,\"deviceType\",\"backedUp\") values($1,'key',$2,$3,0,'multiDevice',true)";
    await db.query(passkeyRow, ["pk1", "08e4779b-748b-43f3-b83e-9c1df4ef2b5a", "cred-1"]);
    await assert.rejects(db.query(passkeyRow, ["pk2", "someone-else", "cred-2"]));
    await assert.rejects(db.query(passkeyRow, ["pk3", "08e4779b-748b-43f3-b83e-9c1df4ef2b5a", "cred-1"]));
    const claim = async (outcome = "accepted", subject = "Subject") =>
      (
        await db.query(
          "select public.pewss_claim_decision($1,$2,$3,$4,$5,$6,$7) as result",
          [id, outcome, subject, "Body", decision.sender, actor, lease],
        )
      ).rows[0].result;
    const trash = async (deleted) => (await db.query("select public.pewss_set_application_deleted($1,$2,$3) as result", [id,deleted,actor])).rows[0].result;
    assert.equal(await trash(true), "ok");
    const deletedAt = (await db.query("select deleted_at from public.pewss_applications where id=$1", [id])).rows[0].deleted_at;
    assert.ok(deletedAt);
    assert.equal((await claim()).result, "missing");
    assert.equal(await trash(true), "ok");
    assert.deepEqual((await db.query("select deleted_at from public.pewss_applications where id=$1", [id])).rows[0].deleted_at, deletedAt);
    assert.equal(await trash(false), "ok");
    assert.equal(await trash(false), "ok");
    assert.equal((await db.query("select deleted_at,deleted_by from public.pewss_applications where id=$1", [id])).rows[0].deleted_at, null);
    const first = await claim();
    assert.equal(await trash(true), "busy");
    assert.equal(first.result, "claimed");
    assert.equal(first.decision.recipient, "applicant@example.com");
    assert.equal((await claim("rejected")).result, "busy");
    await db.query(
      "update public.pewss_decisions set lease_until=now()-interval '1 minute',state='uncertain'",
    );
    assert.equal((await claim("rejected")).result, "immutable");
    assert.equal(await trash(true), "busy");
    const retry = await claim();
    assert.equal(retry.decision.id, first.decision.id);
    await db.query(
      "update public.pewss_decisions set created_at=now()-interval '24 hours',lease_until=now()-interval '1 minute'",
    );
    assert.equal((await claim()).result, "expired");
    const finished = await db.query(
      "select public.pewss_finish_decision($1,$2,$3) as ok",
      [first.decision.id, lease, "provider-id"],
    );
    assert.equal(finished.rows[0].ok, true);
    assert.equal((await claim()).result, "sent");
    assert.equal(
      (await db.query("select status from public.pewss_applications")).rows[0]
        .status,
      "accepted",
    );
    assert.equal(await trash(true), "ok");
    assert.equal((await claim()).result, "missing");
    assert.equal(await trash(false), "ok");
    assert.equal((await claim()).result, "sent");
    assert.equal((await db.query("select count(*)::int as n from public.pewss_decisions")).rows[0].n, 1);
    const dbStub = `data:text/javascript,${encodeURIComponent("export const query = (...args) => globalThis.__trashTestDb.query(...args);")}`;
    globalThis.__trashTestDb = db;
    try {
      const { listApplicants } = await import(await moduleUrl("../lib/admin/applications.ts", { 'import "server-only";': "", '"./database"': JSON.stringify(dbStub) }));
      assert.equal((await listApplicants("", "", 1)).count, 1);
      await trash(true);
      assert.deepEqual((await listApplicants("", "", 1)).counts, [0,0,0,0]);
      assert.equal((await listApplicants("", "", 1)).count, 0);
      const removed = await listApplicants("Test", "accepted", 1, true);
      assert.equal(removed.count, 1);
      assert.equal(removed.applicants[0].id, id);
      await trash(false);
      assert.equal((await listApplicants("", "", 1, true)).count, 0);
      assert.deepEqual((await listApplicants("", "", 1)).counts, [1,0,1,0]);
    } finally { delete globalThis.__trashTestDb; }
    const rate = async () =>
      (
        await db.query(
          "select public.pewss_auth_limit('test-limit',60,1) as allowed",
        )
      ).rows[0].allowed;
    assert.equal(await rate(), true);
    assert.equal(await rate(), false);
  } finally {
    await db.close();
  }
});

test("email import preserves multiline responses and requires the original acknowledgement", async () => {
  const { parseApplicationEmail } = await import(
    await moduleUrl("../lib/admin/import.ts")
  );
  const { buildApplicationEmail } = await import(
    await moduleUrl("../lib/applications.ts")
  );
  const application = {
    name: "Example Applicant",
    email: "example@example.com",
    institution: "",
    careerStage: "PhD student",
    country: "Ireland",
    researchInterests: "First paragraph\n\nSecond paragraph",
    biography: "A biography",
    statement: "A statement",
    website: "",
    orcid: "",
    ects: "No",
    photo: null,
    photoConsent: false,
    privacyAcknowledgement: true,
  };
  const email = buildApplicationEmail(
    application,
    "PEWSS <applications@mail.pewss.org>",
    `PEWSS-2027-${id}`,
  );
  const parsed = parseApplicationEmail(email.text);
  assert.equal(parsed.email, application.email);
  assert.equal(parsed.researchInterests, application.researchInterests);
  assert.equal(parsed.institution, "");
  assert.ok(!email.text.includes("Adam Loughnane"));
  assert.ok(!email.html.includes("Adam Loughnane"));
  const legacy = email.text.replace("to the organizing team for", "to Adam Loughnane for");
  assert.equal(parseApplicationEmail(legacy).email, application.email);
  assert.throws(() => parseApplicationEmail(email.text.replace("Acknowledged:", "Not acknowledged:")));
  for (const outcome of ["accepted", "rejected"]) {
    const draft = decisionTemplate("Example Applicant", outcome);
    assert.ok(!draft.body.includes("Adam Loughnane"));
    assert.ok(draft.body.endsWith("The organizing team"));
  }
  assert.throws(() =>
    parseApplicationEmail(
      email.text.replace("Privacy acknowledgement", "Missing label"),
    ),
  );
});
