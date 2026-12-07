import { memberRequest, storyResponse } from "@/server/stories/http.mts";
import { removeHistory } from "@/server/stories/progress.mts";

export function DELETE(request: Request) {
  return storyResponse(async () => removeHistory(await memberRequest(request)));
}
