import { addClassicHandler } from "../../../../../server/http/reactions";
import { photoDeps } from "../../../photo-deps";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return addClassicHandler(req, id, photoDeps());
}
