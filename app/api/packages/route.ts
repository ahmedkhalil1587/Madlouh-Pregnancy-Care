import { currentAppUser, jsonError } from "../_shared";
import { loadPackageCatalog } from "@/lib/packages";
export async function GET() {
  const { auth, app } = await currentAppUser();
  if (!auth || !app) return jsonError("يلزم تسجيل الدخول", 401);
  return Response.json({ packages: await loadPackageCatalog() });
}
