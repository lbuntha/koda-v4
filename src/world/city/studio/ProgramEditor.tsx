import { useState } from "react";
import { Plus, Save, Upload } from "lucide-react";
import { UIButton, UICard, UIInput, UILanguageTabs, UISelect, UITabs } from "../../../components/ui";
import { growingPlaces } from "../../../lib/cityGrowth";
import { useContentLanguages, type Texts } from "../../../lib/contentLanguages";
import { useT } from "../../../lib/i18n";
import { localDayOf } from "../../../lib/learning/learningLog";
import { accessToken, request } from "../../../lib/sync";
import { hasLesson, programPath, words, type CityVisit, type Program, type Question } from "../program/program";
import { CARD_PLACES } from "./cityCards";
import { PicturePicker } from "../../../puzzles/studio/PicturePicker";

type Drafts = { live: Program; drafts: { author: string; body: Program }[] };
const question = (): Question => ({ prompt: {}, choices: [{}, {}], answer: 0 });
const time = (minutes: number) => [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2,"0")).join(":");

export function ProgramEditor({ canPublish }: { canPublish: boolean }) {
  const { t } = useT();
  const languages = useContentLanguages();
  const [lang, setLang] = useState(languages[0]?.code ?? "en");
  const [source, setSource] = useState<Drafts>();
  const [program, setProgram] = useState<Program>();
  const [tab, setTab] = useState<"visits" | "growth">("visits");
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState(false);
  const label = (key: string, n = 0) => t(`world.city.grow.${key}`, { n });
  async function load() {
    setBusy("load");
    try {
      const data = await request<Drafts>(programPath + "/drafts", { token: await accessToken() });
      setSource(data);
      setProgram(data.live);
      setNotice("");
    } catch { setNotice("loadError"); }
    finally { setBusy(""); }
  }
  if (!source || !program) return <div>
    <UIButton variant="secondary" isLoading={busy === "load"} onClick={load}>{label("program")}</UIButton>
    {notice && <span role="alert">{label(notice)}</span>}
  </div>;

  const visit = program.visits[index];
  function edit(change: (copy: Program, row: CityVisit) => void) {
    if (!program) return;
    const copy = structuredClone(program);
    change(copy, copy.visits[index]);
    setProgram(copy);
    setNotice("");
  }
  function input(title: string, texts: Texts, write: (copy: Program, row: CityVisit, value: string) => void, limit = 80) {
    return <label className="koda-admin-label block">{title}
      <UIInput lang={lang} maxLength={limit} value={texts[lang] ?? ""} onChange={e => edit((p,v) => write(p,v,e.target.value))} />
    </label>;
  }
  const filled = (code: string) => program.visits.every(v => hasLesson(v,code)) &&
    Object.values(program.growth).every(g => [g.need,...g.stages].every(text => words(text,code)));
  const ready = languages.every(l => filled(l.code)) && program.visits.every(v =>
    v.firstDay && v.startMinute < v.endMinute && v.repeatDays >= 1 && v.repeatDays <= 365);
  async function save(action: "publish" | "draft") {
    if (action === "publish" && !ready) { setNotice("invalid"); return; }
    setBusy(action);
    try {
      await request(programPath + "/" + action, { method: "PUT", token: await accessToken(), body: program });
      setNotice(action === "publish" ? "published" : "saved");
      const data = await request<Drafts>(programPath + "/drafts", { token: await accessToken() });
      setSource(data);
    } catch { setNotice("invalid"); }
    finally { setBusy(""); }
  }
  return <UICard className="space-y-4 p-4">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="koda-admin-section-title mr-auto">{label("program")}</h2>
      <UIButton variant="secondary" onClick={() => setProgram(undefined)}>{t("admin.cityStudio.cancel")}</UIButton>
      <UIButton variant="secondary" icon={<Save />} disabled={!!busy} isLoading={busy === "draft"} onClick={() => save("draft")}>{label(busy === "draft" ? "saving" : "save")}</UIButton>
      {canPublish && <UIButton icon={<Upload />} disabled={!!busy} isLoading={busy === "publish"} onClick={() => save("publish")}>{label(busy === "publish" ? "saving" : "publish")}</UIButton>}
    </div>
    {notice && <p role="status">{label(notice)}</p>}
    <fieldset disabled={!!busy} className="min-w-0 space-y-3">
      <div className="flex flex-wrap gap-2">
        <UIButton variant="secondary" onClick={() => { setIndex(0); setProgram(source.live); }}>{label("published")}</UIButton>
        {source.drafts.map((d,i) => <UIButton key={d.author} variant="secondary" onClick={() => { setIndex(0); setProgram(d.body); }}>{label("draft")} {i+1}</UIButton>)}
        <UIButton variant="ghost" aria-pressed={preview} onClick={() => setPreview(!preview)}>{label("preview")}</UIButton>
      </div>
      <UITabs label={label("program")} items={([{ id:"visits", label:label("visits") },{ id:"growth", label:label("growth") }] as const)} value={tab} onChange={setTab} />
      <UILanguageTabs languages={languages} value={lang} onChange={setLang} filled={filled} />
      {tab === "growth" ? <div className="grid gap-4 md:grid-cols-2">
        {growingPlaces.map(id => <UICard key={id} className="space-y-2 p-3">
          <h3 className="koda-admin-card-title">{t(`world.city.place.${id}`)}</h3>
          {preview ? <p lang={lang}>{words(program.growth[id].need,lang)} · {program.growth[id].stages.map(s => words(s,lang)).join(" → ")}</p> : <>
            {input(label("instruction"),program.growth[id].need,(p,_,value) => p.growth[id].need[lang] = value,300)}
            {program.growth[id].stages.map((stage,i) => <div key={i}>
              {input(t("world.city.grow.stage",{ n:i,total:program.growth[id].stages.length-1 }),stage,(p,_,value) => p.growth[id].stages[i][lang] = value)}
              <div className="mt-1">
                <span className="koda-admin-label block">{label("stagePicture")}</span>
                <PicturePicker value={program.growth[id].pictures?.[i] ?? ""} onChange={picture => edit(p => {
                  const list = [...(p.growth[id].pictures ?? [])];
                  while (list.length < p.growth[id].stages.length) list.push("");
                  list[i] = picture;
                  p.growth[id].pictures = list;
                })} />
              </div>
            </div>)}
          </>}
        </UICard>)}
      </div> : <>
        <div className="flex flex-wrap gap-2">
          <UISelect aria-label={label("visits")} value={index} onChange={e => setIndex(Number(e.target.value))}>
            {program.visits.map((v,i) => <option key={v.id} value={i}>{words(v.name,lang) || v.id}</option>)}
          </UISelect>
          <UIButton icon={<Plus />} variant="secondary" onClick={() => {
            edit(p => p.visits.push({ id:"visit-"+Date.now(), place:"library", kind:"visitor", name:{}, firstDay:localDayOf(new Date()),
              repeatDays:7, startMinute:1020, endMinute:1080, questions:[question(),question()] }));
            setIndex(program.visits.length);
            setPreview(false);
          }}>{label("add")}</UIButton>
          <UIButton variant="ghost" disabled={program.visits.length === 1} onClick={() => {
            edit(p => p.visits.splice(index,1)); setIndex(0);
          }}>{label("remove")}</UIButton>
        </div>
        {preview ? <UICard className="space-y-2 p-4" lang={lang}>
          <h3>{words(visit.name,lang)}</h3>
          {visit.questions.map((q,i) => <p key={i}>{words(q.prompt,lang)} · {q.choices.map(c => words(c,lang)).join(" / ")}</p>)}
        </UICard> : <>
          {input(label("name"),visit.name,(_,v,value) => v.name[lang] = value)}
          <div className="grid gap-3 md:grid-cols-3">
            <label>{t("admin.cityStudio.colPlace")}<UISelect value={visit.place} onChange={e => edit((_,v) => v.place = e.target.value as CityVisit["place"])}>
              {CARD_PLACES.filter(p => p !== "signs").map(id => <option key={id} value={id}>{t(`world.city.place.${id}`)}</option>)}
            </UISelect></label>
            <label>{t("admin.cityStudio.colKind")}<UISelect value={visit.kind} onChange={e => edit((_,v) => v.kind = e.target.value as CityVisit["kind"])}>
              {["visitor","event"].map(id => <option key={id} value={id}>{label(id)}</option>)}
            </UISelect></label>
            <label>{label("first")}<UIInput type="date" value={visit.firstDay} onChange={e => edit((_,v) => v.firstDay = e.target.value)} /></label>
            <label>{label("cycle")}<UIInput type="number" min={1} max={365} value={visit.repeatDays} onChange={e => edit((_,v) => v.repeatDays = Number(e.target.value))} /></label>
            {(["startMinute","endMinute"] as const).map(key => <label key={key}>{label(key === "startMinute" ? "start" : "end")}
              <UIInput type="time" value={time(visit[key])} onChange={e => {
                const [h,m] = e.target.value.split(":").map(Number);
                if (Number.isFinite(m)) edit((_,v) => v[key] = h*60+m);
              }} />
            </label>)}
          </div>
          {visit.questions.map((q,i) => <UICard key={i} className="space-y-2 p-3">
            {input(label("question",i+1),q.prompt,(_,v,value) => v.questions[i].prompt[lang] = value,300)}
            {q.choices.map((choice,j) => <div key={j}>{input(label("choice",j+1),choice,(_,v,value) => v.questions[i].choices[j][lang] = value)}</div>)}
            <label>{label("correct")}<UISelect value={q.answer} onChange={e => edit((_,v) => v.questions[i].answer = Number(e.target.value))}>
              {q.choices.map((c,j) => <option key={j} value={j}>{words(c,lang) || label("choice",j+1)}</option>)}
            </UISelect></label>
            <UIButton variant="ghost" disabled={visit.questions.length <= 2} onClick={() => edit((_,v) => v.questions.splice(i,1))}>{label("remove")}</UIButton>
          </UICard>)}
          <UIButton variant="secondary" disabled={visit.questions.length >= 5} onClick={() => edit((_,v) => v.questions.push(question()))}>{label("addQuestion")}</UIButton>
        </>}
      </>}
    </fieldset>
  </UICard>;
}
