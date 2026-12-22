/** SC12a · City Studio's calls to the server. Staff only, never cached, never quiet: a failed action must be seen. */
import { accessToken, request } from "../../../lib/sync";
import { cacheSystemSetting } from "../../../lib/sync/system";
import { CONTENT_LANGUAGES_SETTING, serialiseContentLanguages, type ContentLanguage } from "../../../lib/contentLanguages";
import { cardBody, type CardStatus, type CityCard, type StudioCard } from "./cityCards";

const call = async <T,>(path: string, method: "GET" | "POST" | "PATCH" | "DELETE" = "GET", body?: unknown) =>
  request<T>(path, { method, token: await accessToken(), ...(body === undefined ? {} : { body }) });

export const CityStudioAPI = {
  list: () => call<{ cards: StudioCard[]; canPublish: boolean }>("/city-cards/studio"),
  create: (card: CityCard) => call<StudioCard>("/city-cards/studio", "POST", cardBody(card)),
  save: (card: CityCard) => call<StudioCard>(`/city-cards/studio/${encodeURIComponent(card.id)}`, "PATCH", cardBody(card)),
  status: (id: string, status: CardStatus) => call<StudioCard>(`/city-cards/studio/${encodeURIComponent(id)}/status`, "POST", { status }),
  remove: (id: string) => call<void>(`/city-cards/studio/${encodeURIComponent(id)}`, "DELETE"),
  /** The content language list, saved as a system setting so every device gets it. */
  async saveLanguages(languages: readonly ContentLanguage[]): Promise<void> {
    const result = await call<{ value: string }>(`/system/settings/${CONTENT_LANGUAGES_SETTING}`, "PATCH", { value: serialiseContentLanguages(languages) });
    cacheSystemSetting(CONTENT_LANGUAGES_SETTING, result.value);
  },
};
