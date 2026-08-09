import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/modules/auth/require-admin";
import { deleteFilterPreset, listFilterPresets, saveFilterPreset } from "@/modules/analytics/filter-presets";
import { parsePortfolioFilter, serializePortfolioFilter } from "@/modules/analytics/filter";
import type { PortfolioFilter } from "@/modules/analytics/types";

async function savePreset(formData: FormData) {
  "use server";
  const session = await requireAdmin();
  const name = String(formData.get("name") ?? "");
  const filter = parsePortfolioFilter(new URLSearchParams(String(formData.get("filter") ?? "")));
  await saveFilterPreset(session.user.id, name, filter);
  revalidatePath("/dashboard");
}

async function removePreset(formData: FormData) {
  "use server";
  const session = await requireAdmin();
  await deleteFilterPreset(session.user.id, String(formData.get("presetId") ?? ""));
  revalidatePath("/dashboard");
}

export async function FilterPresetMenu({ filter }: Readonly<{ filter: PortfolioFilter }>) {
  const session = await requireAdmin();
  const presets = await listFilterPresets(session.user.id);
  return <section className="filter-presets panel">
    <h2>저장된 필터</h2>
    <form action={savePreset}>
      <input type="hidden" name="filter" value={serializePortfolioFilter(filter).toString()} />
      <label>프리셋 이름<input name="name" maxLength={80} required /></label><button type="submit">현재 필터 저장</button>
    </form>
    <ul>{presets.map((preset) => <li key={preset.id}>
      <Link href={`/dashboard?${serializePortfolioFilter(preset.filter)}`}>{preset.name}</Link>
      <form action={removePreset}><input type="hidden" name="presetId" value={preset.id} /><button type="submit">삭제</button></form>
    </li>)}</ul>
  </section>;
}
