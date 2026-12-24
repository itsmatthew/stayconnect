import { blobPhotos } from "../../server/blob-photos";
import type { PhotoDeps } from "../../server/http/photos";
import { deps } from "./deps";

/** The real dependencies for the two photo routes: the usual ones, and private storage. */
export const photoDeps = (): PhotoDeps => ({ ...deps(), photos: blobPhotos });
