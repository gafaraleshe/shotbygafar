/*
 * The Worker in front of the static site (out/): the form and studio
 * endpoints, and the redirect to www. Cloudflare serves images and scripts
 * without starting it.
 */
import { POST as booking } from "./booking";
import { POST as contact } from "./contact";
import { GET as studio } from "./studio";

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } };
type Handler = (request: Request) => Promise<Response>;

const API: Record<string, { method: string; handler: Handler }> = {
  "/api/booking": { method: "POST", handler: booking },
  "/api/contact": { method: "POST", handler: contact },
  "/api/studio": { method: "GET", handler: studio },
};

const site = {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (url.hostname === "shotbygafar.com") {
      url.hostname = "www.shotbygafar.com";
      return Response.redirect(url.toString(), 308);
    }

    const api = Object.hasOwn(API, url.pathname) ? API[url.pathname] : null;
    if (!api) return env.ASSETS.fetch(request);
    if (request.method !== api.method) {
      return new Response("Method not allowed", {
        status: 405,
        headers: { Allow: api.method },
      });
    }
    const res = await api.handler(request);
    // Enquiries are personal data: never cache them.
    res.headers.set("Cache-Control", "no-store");
    return res;
  },
};

export default site;
