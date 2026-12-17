import "server-only";
import { redirect } from "next/navigation";
import { verificarAdministrador } from "./adminAuth";
export async function exigirAdministradorGestao() {
  const administrador = await verificarAdministrador();
  if (!administrador) redirect("/login");
  return administrador;
}
