import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/core/auth";

// Better Auth handles auth rate limiting. A separate IP-wide minimum interval
// for session reads incorrectly logged out UI state across concurrent tabs.
export async function POST(request: Request) {
  const auth = await getAuth();
  return toNextJsHandler(auth.handler).POST(request);
}
export async function GET(request: Request) {
  const auth = await getAuth();
  return toNextJsHandler(auth.handler).GET(request);
}
