import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const data = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
async function moduleUrl(path, replacements = {}) {
  let source = await readFile(new URL(path, import.meta.url), "utf8");
  for (const [from,to] of Object.entries(replacements)) source = source.replaceAll(from,to);
  return data(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText);
}
test("delete/restore requires administrator, same origin and explicit confirmation; never sends email", async () => {
  const id = "42e5f0ce-3e6a-4c22-81ea-3923f2502ffb";
  const actor = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const calls = [];
  let result = "ok";
  const oldFetch = globalThis.fetch;
  globalThis.fetch = () => assert.fail("Trash operations must never send email");
  globalThis.__trashAdmin = {id: actor};
  globalThis.__trashQuery = async (...args) => { calls.push(args); return {rows:[{result}]}; };
  try {
    const applicationUrl = await moduleUrl("../lib/applications.ts");
    const auth = data("export const administrator = async () => globalThis.__trashAdmin; export const adminConfigured = () => true;");
    const server = await moduleUrl("../lib/admin/server.ts", {'import "server-only";': "", '"../applications"': JSON.stringify(applicationUrl), '"./auth"': JSON.stringify(auth)});
    const {POST} = await import(await moduleUrl("../app/api/admin/applicants/[id]/trash/route.ts", {
      '"../../../../../../lib/admin/database"': JSON.stringify(data("export const query = (...args) => globalThis.__trashQuery(...args);")),
      '"../../../../../../lib/admin/server"': JSON.stringify(server),
      '"../../../../../../lib/admin/model"': JSON.stringify(await moduleUrl("../lib/admin/model.ts")),
    }));
    const request = (body={action:"delete",confirm:true}, origin="https://pewss.org") => new Request("https://pewss.org/api/admin/applicants/"+id+"/trash", {method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify(body)});
    const context = {params:Promise.resolve({id})};
    assert.equal((await POST(request(undefined,"https://other.example"), context)).status,403);
    globalThis.__trashAdmin = null;
    assert.equal((await POST(request(),context)).status,401);
    globalThis.__trashAdmin = {id:actor};
    assert.equal((await POST(request(),{params:Promise.resolve({id:"invalid"})})).status,404);
    for (const body of [null,{}, {action:"delete"},{action:"purge",confirm:true}]) assert.equal((await POST(request(body),context)).status,400);
    assert.equal(calls.length,0);
    for (const action of ["delete","restore"]) {
      const response=await POST(request({action,confirm:true,actor:"forged"}),context);
      assert.equal(response.status,200);
      assert.match(response.headers.get("Cache-Control"),/private, no-store/);
      assert.deepEqual(calls.at(-1)[1],[id,action==="delete",actor]);
    }
    for (const [state,status] of [["busy",409],["missing",404],["unexpected",503]]) {result=state; assert.equal((await POST(request(),context)).status,status);}
  } finally {globalThis.fetch=oldFetch; delete globalThis.__trashAdmin; delete globalThis.__trashQuery;}
});
