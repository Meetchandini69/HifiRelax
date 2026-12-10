// Types for the Workers-only module used by src/worker.ts.
declare module "cloudflare:node" {
  export function handleAsNodeRequest(port: number, request: Request): Promise<Response>;
  export function httpServerHandler(options: { port: number }): { fetch(request: Request): Promise<Response> };
}
