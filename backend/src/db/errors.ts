export function isDbError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  return code === "28P01" || code === "ECONNREFUSED" || code === "ENOTFOUND" || code === "3D000";
}
