export type Role = "CLIENT" | "CREATOR" | "ADMIN";
export function home(role: Role, complete: boolean) {
  return role === "ADMIN"
    ? "/admin"
    : !complete
      ? "/onboarding/" + role.toLowerCase()
      : "/" + role.toLowerCase();
}
export function localPath(input: unknown) {
  if (
    typeof input !== "string" ||
    !/^\/(?!\/)/.test(input) ||
    /[\\\r\n]/.test(input)
  )
    return undefined;
  return input;
}
