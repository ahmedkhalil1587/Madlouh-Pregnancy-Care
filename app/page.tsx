import { requireSessionUser } from "./auth";
import PregnancyApp from "./pregnancy-app";
import AdminApp from "@/components/admin/admin-app";
import PatientApp from "@/components/patient-app";
export const dynamic = "force-dynamic";
export default async function Home() {
  const user = await requireSessionUser("/");
  if (user.role === "admin") return <AdminApp name={user.displayName} />;
  if (user.role === "patient") return <PatientApp name={user.displayName} />;
  return <PregnancyApp authName={user.displayName} />;
}
