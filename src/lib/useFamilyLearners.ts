import { useCallback, useEffect, useState } from "react";
import { translate } from "./i18n";
import { ApiError, accessToken, request, useSession } from "./sync";

export interface FamilyLearner {
  id: string;
  displayName: string;
  avatarSeed: string;
}

/** The family's children and the one on screen; a child's own session is always itself. */
export function useFamilyLearners(startWith?: string | null) {
  const session = useSession();
  const own = session?.learnerId ?? null;
  const [learners, setLearners] = useState<FamilyLearner[] | null>(null);
  const [chosen, setChosen] = useState(startWith ?? "");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const body = await request<{ learners: FamilyLearner[] }>("/learners", { token: await accessToken() });
      setLearners(body.learners);
    } catch (caught) {
      setError((caught as ApiError).message || translate("friends.loadError"));
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (startWith) setChosen(startWith); }, [startWith]);

  const learner = learners?.find((row) => row.id === (own ?? chosen)) ?? (own ? undefined : learners?.[0]);
  return { learners: learners ?? [], learner, learnerId: own ?? learner?.id ?? "", loading: !learners && !error, error, choose: setChosen, reload: load };
}
