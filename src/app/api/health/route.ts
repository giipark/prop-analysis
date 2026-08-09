import { checkDatabase } from "@/modules/database/client";

export async function GET(): Promise<Response> {
  const databaseReady = await checkDatabase();

  if (!databaseReady) {
    return Response.json(
      { status: "unavailable", database: "down" },
      { status: 503 },
    );
  }

  return Response.json({ status: "ok", database: "up" });
}
