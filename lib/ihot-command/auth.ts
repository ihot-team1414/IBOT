import { timingSafeEqual } from "node:crypto";

export function isIhotCommandRequestAuthorized(request: Request): boolean {
  const configuredKey = process.env.IHOT_COMMAND_API_KEY;
  const authorization = request.headers.get("authorization");

  if (!configuredKey || !authorization?.startsWith("Bearer ")) return false;

  const suppliedKey = authorization.slice("Bearer ".length);
  const expected = Buffer.from(configuredKey);
  const supplied = Buffer.from(suppliedKey);

  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}
