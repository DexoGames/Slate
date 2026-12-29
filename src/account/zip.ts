/** Anything that can be written as JSON, as short text and back. */
const through = (b: Blob, by: CompressionStream | DecompressionStream) => new Response(b.stream().pipeThrough(by as ReadableWritablePair<Uint8Array, BufferSource>)).blob();

export async function zip(x: unknown): Promise<string> {
  const bytes = new Uint8Array(await (await through(new Blob([JSON.stringify(x)]), new CompressionStream("gzip"))).arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
export async function unzip<T>(s: string): Promise<T> {
  const bytes = Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  return JSON.parse(await (await through(new Blob([bytes]), new DecompressionStream("gzip"))).text()) as T;
}
