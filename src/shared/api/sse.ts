/**
 * Reads a `text/event-stream` body and calls `onEvent` once per event with its parsed JSON data and its `id`, if any.
 * An event ends at a blank line; `data:` lines of one event are joined, as the SSE format defines.
 */
export async function readEventStream(body: ReadableStream<Uint8Array>, onEvent: (event: string, data: unknown, id?: string) => void) {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let name = "";
  let data = "";
  let id: string | undefined;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const raw of lines) {
        const line = raw.replace(/\r$/, "");
        if (line === "") {
          if (name && data) {
            // Parsing and sequence errors must reach the caller so it can resume.
            onEvent(name, JSON.parse(data), id);
          }
          name = "";
          data = "";
          id = undefined;
        } else if (line.startsWith("id:")) {
          id = line.slice(3).trim();
        } else if (line.startsWith("event:")) {
          name = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          data += (data ? "\n" : "") + line.slice(5).replace(/^ /, "");
        }
      }
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
}
