import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DoorOpen, LogOut } from "lucide-react";
import type { HouseRoomId } from "../../lib/houseParts";
import { useT } from "../../lib/i18n";
import { useHouseVisit, type HouseAct } from "../../lib/presence/houseVisits";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { World3D } from "../../skills/kit/world3d/World3D";
import { useDayPhase } from "../../skills/kit/world3d/time/useDayPhase";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GlassDock } from "../../skills/kit/world3d/ui/GlassDock";
import { ZoomButtons } from "../../skills/kit/world3d/ui/GlassMenu";
import { GlassTiles } from "../../skills/kit/world3d/ui/GlassTiles";
import { GLASS_TEXT } from "../../skills/kit/world3d/ui/glass";
import { useCityTime } from "../city/useCityTime";
import { useDoorSound } from "../useDoorSound";
import { useOutfit } from "../useOutfit";
import { WorldLoading } from "../WorldLoading";
import { WorldScreen } from "../WorldScreen";
import { ActButtons } from "./HouseGuests";
import { HouseIcon, RoomIcon } from "./HouseIcon";
import { buildHouse, type HouseHandle, type HouseView } from "./houseScene";
import { styleFrom, styleTo, type HouseStyle } from "./houseState";

/**
 * At a friend's house. Koda knocks and waits in the garden; when the friend
 * says "Come in", the house opens and Koda can look in every room. The friend
 * is there too, and they can wave and dance. Nothing here can be changed.
 */
export function VisitPage({ learner, friend, onLeave }: { learner: string; friend: { id: string; name: string }; onLeave(): void }) {
  const { t } = useT();
  const avatar = useKodaAvatar();
  const outfit = useOutfit(learner, avatar);
  const phase = useDayPhase(useCityTime().rules);
  const doorSound = useDoorSound(learner);
  const [room, setRoom] = useState<HouseRoomId | null>(null);
  const [covered, setCovered] = useState(0);
  const { visit, act } = useHouseVisit(learner, friend.id, room);
  const inside = visit?.state === "in";
  const name = visit?.host?.nickname || friend.name;

  const drawn = JSON.stringify(visit?.house ?? null);
  const view = useMemo<HouseView | null>(() => {
    const house = visit?.house;
    if (!house) return null;
    /* Through the same check as our own saved style: an unknown look is the simple house. */
    return { built: house.built, style: styleFrom(styleTo(house.style as HouseStyle)), have: new Set(house.have), sign: { lines: ["", t("world.house.visit.house", { name }), ""] } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn, name]);

  const scene = useRef<HouseHandle | null>(null);
  const cover = useRef(0.32);
  const now = useRef({ view, phase, avatar });
  now.current = { view, phase, avatar };
  const build = useMemo<ReturnType<typeof buildHouse>>(() => (ctx) => buildHouse(now.current.view!, { cover: cover.current, phase: now.current.phase, room: null, avatar: now.current.avatar, guest: true })(ctx), []);
  const visitors = useMemo(() => visit?.host && visit.state !== "out" ? [{ id: "host", appearance: visit.host.appearance, at: visit.host.room ?? ("garden" as const), act: visit.host.act }] : [], [visit]);
  useEffect(() => { if (view) scene.current?.show(view); }, [view]);
  useEffect(() => scene.current?.setPhase(phase), [phase]);
  useEffect(() => scene.current?.setVisitors(visitors), [visitors]);

  /* Let in: the door opens and Koda goes in. Asked to go, or nobody home any more: back out to the garden. */
  const goTo = (id: HouseRoomId) => {
    setRoom(id);
    scene.current?.visit(id);
  };
  const firstRoom = view?.built.includes("living") ? "living" : "bedroom";
  /* Before the rooms can be tapped, so a quick tap on another one is never undone. */
  useLayoutEffect(() => {
    setRoom(inside ? firstRoom : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inside]);
  useEffect(() => {
    if (inside) scene.current?.visit(firstRoom);
    else scene.current?.openFront(false);
    // Only when the answer changes, not when a room is added.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inside]);

  const wave = (kind: HouseAct["kind"]) => {
    scene.current?.act(kind);
    act(kind);
  };
  const words = t(`world.house.visit.${visit?.state ?? "knocking"}`, { name });
  return (
    <WorldScreen title={t("world.house.visit.house", { name })} onBack={onLeave} backLabel={t("world.house.visit.leave")} tint="#e0f2fe" testId="house-visit">
      {() => (
        <>
          <div className="relative min-h-0 flex-1 [&>*]:h-full">
            {view ? (
              <World3D build={build} label={t("world.house.visit.house", { name })} outfit={outfit} loading={<WorldLoading />}
                fallback={<div className="grid h-full place-items-center bg-gradient-to-b from-sky-100 to-emerald-100 pb-56"><HouseIcon look={view.style.look} paint={view.style.out} size={170} /></div>}
                onPick={(id) => { if (inside && id.startsWith("room:")) goTo(id.slice(5) as HouseRoomId); }}
                onReady={(handle) => {
                  scene.current = handle;
                  handle.onDoor = doorSound;
                  handle.show(now.current.view!);
                  handle.setPhase(now.current.phase);
                  handle.setCover(cover.current);
                  handle.setVisitors(visitors);
                  if (inside) handle.visit(room ?? firstRoom);
                }} />
            ) : visit ? <div className="h-full bg-gradient-to-b from-sky-100 to-emerald-100" /> : <WorldLoading />}
          </div>
          {view && <ZoomButtons above={covered} onZoom={(f) => scene.current?.zoom(f)} inLabel={t("world.city.zoomIn")} outLabel={t("world.city.zoomOut")} />}
          {visit && (
            <GlassDock label={t("world.house.visit.house", { name })} onCover={(part) => { cover.current = part; setCovered(part); scene.current?.setCover(part); }}>
              <div className="space-y-3">
                <p role="status" className={`${GLASS_TEXT} flex items-center justify-center gap-2 text-center`}>{inside && <DoorOpen aria-hidden className="size-5 shrink-0 text-emerald-700" />}{words}</p>
                {inside && view && (
                  <GlassTiles label={t("world.house.visit.house", { name })} chosen={room} onPick={goTo}
                    tiles={view.built.map((id) => ({ id, label: t(`world.house.room.${id}`), picture: <RoomIcon id={id} /> }))} />
                )}
                {(inside || visit.state === "knocking") && <ActButtons onAct={wave} />}
                <GlassButton wide icon={<LogOut />} onClick={onLeave}>{t("world.house.visit.leave")}</GlassButton>
              </div>
            </GlassDock>
          )}
        </>
      )}
    </WorldScreen>
  );
}
