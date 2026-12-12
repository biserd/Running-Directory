export function canonicalCity(path:string) {
  const m=/^\/races\/state\/([a-z0-9-]+)\/city\/([a-z0-9-]+)\/?$/.exec(path);
  return m ? "/state/"+m[1]+"/city/"+m[2] : null;
}
export function privatePath(path:string) {
  return /^\/(api|mcp|auth|admin|favorites|compare|alerts|embed|organizers\/dashboard)(\/|$)/i.test(path);
}
export function safeLink(input:string) {
  try {
    const url=new URL(input);
    return url.protocol==="https:" && !url.username && !url.password && !url.port &&
      !/[\s\\]/.test(input) && /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname)
      && !/\.(local|internal|localhost)$/i.test(url.hostname);
  } catch { return false; }
}
