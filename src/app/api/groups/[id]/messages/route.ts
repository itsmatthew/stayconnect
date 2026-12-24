import { sendMessageHandler } from "../../../../../server/http/messages";
import { deps } from "../../../deps";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return sendMessageHandler(req, id, deps());
}
