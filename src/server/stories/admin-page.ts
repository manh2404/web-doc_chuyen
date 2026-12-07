import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { AccountError } from "@/server/accounts/api.mts";
import { loadActor, StoryError } from "./http.mts";

export const requireStaffPage = cache(async (admin = false) => {
  try {
    return await loadActor(await headers(), admin);
  } catch (error) {
    if (error instanceof AccountError && error.status === 401) redirect("/dang-nhap");
    if ((error instanceof StoryError || error instanceof AccountError) && error.status === 403) notFound();
    throw error;
  }
});

export async function staffResource<T>(operation: () => Promise<T>) {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof StoryError && (error.status === 403 || error.status === 404)) notFound();
    throw error;
  }
}
