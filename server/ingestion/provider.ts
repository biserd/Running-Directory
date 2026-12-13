export type Caller = { token:string; secret:string; acquire?:()=>Promise<()=>Promise<void>> };
export async function providerRequest(url:URL, caller?:Caller, request=fetch) {
  if (!caller?.token || !caller.secret || url.origin!=="https://api.runsignup.com" || url.pathname!=="/rest/races")
    throw new Error("Approved RunSignup caller registration required");
  const target=new URL(url);
  target.searchParams.set("rsu_api_reg",caller.token);
  for (let attempt=0;attempt<3;attempt++) {
    // Workers only supports manual or follow. Reject 3xx below without
    // forwarding either caller credential to a redirect destination.
    const response=await request(target,{
      headers:{"X-RSU-API-REG-SECRET":caller.secret},redirect:"manual",signal:AbortSignal.timeout(40000)
    }).catch((error:unknown)=>{
      // Never log a request URL or provider response containing caller information.
      if (error instanceof Error && ["TimeoutError","AbortError"].includes(error.name)) {
        throw new Error("RunSignup request timed out");
      }
      throw new Error("Provider transport failed");
    });
    if (response.ok) return response;
    if (response.status!==429 && response.status<500) throw new Error("Provider refused request: "+response.status);
    const delay=Number(response.headers.get("retry-after") ?? 2**attempt);
    if (!Number.isFinite(delay) || delay>8 || attempt===2) break;
    await new Promise(resolve=>setTimeout(resolve,Math.max(1,delay)*1000));
  }
  throw new Error("Provider unavailable. Retry in a later run.");
}
