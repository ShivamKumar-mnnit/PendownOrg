// Same-origin proxy to the auth service (auth.anobyt.in) for deploys other than anobyt.in
// (branch deploys, previews). The auth service only allows the anobyt.in origins (CORS), so
// those sites call /auth-api/* here and this forwards the request without the browser's
// Origin header. Production calls the auth service directly (src/lib/auth.js).

const TARGET = process.env.AUTH_SERVICE_URL || "https://auth.anobyt.in";
const PASS = ["authorization", "content-type", "accept"];

export default async function handler(request) {
  const url = new URL(request.url);
  const headers = {};
  for (const h of PASS) {
    const v = request.headers.get(h);
    if (v) headers[h] = v;
  }
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  let res;
  try {
    res = await fetch(TARGET + url.pathname.replace(/^\/auth-api/, "") + url.search, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
    });
  } catch {
    return Response.json({ status: 502, error: "INTERNAL_ERROR", message: "Could not reach the sign-in server." }, { status: 502 });
  }
  const out = new Headers();
  for (const h of ["content-type", "retry-after", "location"]) {
    const v = res.headers.get(h);
    if (v) out.set(h, v);
  }
  out.set("Cache-Control", "no-store");
  return new Response(res.status === 204 ? null : await res.arrayBuffer(), { status: res.status, headers: out });
}

export const config = { path: "/auth-api/*" };
