import { runStore } from "@/lib/runStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function createSseMessage(data: unknown): string {
  return `data: ${JSON.stringify(data)}\n\n`;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ runId: string }> },
) {
  const { runId } = await params;
  const snapshot = runStore.getSnapshot(runId);

  if (!snapshot) {
    return new Response("Run not found", { status: 404 });
  }

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const pushSnapshot = (nextSnapshot: typeof snapshot) => {
        controller.enqueue(encoder.encode(createSseMessage(nextSnapshot)));
      };

      pushSnapshot(snapshot);

      const unsubscribe = runStore.subscribe(runId, pushSnapshot);
      if (!unsubscribe) {
        controller.close();
        return;
      }

      const keepAlive = setInterval(() => {
        controller.enqueue(encoder.encode(": keep-alive\n\n"));
      }, 15_000);

      const close = () => {
        clearInterval(keepAlive);
        unsubscribe();
        controller.close();
      };

      request.signal.addEventListener("abort", close);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
