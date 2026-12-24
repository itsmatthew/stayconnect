import { readPhotoHandler } from "../../../../../server/http/photos";
import { photoDeps } from "../../../photo-deps";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return readPhotoHandler(req, id, photoDeps());
}
