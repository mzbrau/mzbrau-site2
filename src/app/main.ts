import "../styles/typography.css";
import "../styles/global.css";
import "../styles/theatre.css";
import { dismissLoader, mountLoader } from "../components/loading-screen/loading-screen";
import { mountNavigation } from "../components/navigation/navigation";
import { ProjectPanel } from "../components/project-panel/project-panel";
import { ACTS } from "../theatre/score";
import { placards, playbillMarkup } from "./playbill";

const loader = mountLoader();
const app = document.querySelector<HTMLElement>("#app");
if (!app) {
  throw new Error("Missing #app");
}

app.innerHTML = playbillMarkup();
const page = document.documentElement;
const sections = [...app.querySelectorAll<HTMLElement>(".act")];
const captions = sections.map((section) => section.querySelector<HTMLElement>(".caption")!);
const backstage = app.querySelector<HTMLElement>("#backstage")!;
const cueLight = app.querySelector<HTMLElement>(".cue-light")!;
const panel = new ProjectPanel();
const navigation = mountNavigation(ACTS.map((act) => act.id));

let backstageOpener: HTMLElement | null = null;
function setBackstage(open: boolean): void {
  if (backstage.hidden === !open) return;
  backstage.hidden = !open;
  if (open) {
    backstageOpener = document.activeElement as HTMLElement;
    backstage.querySelector<HTMLElement>("[data-close-backstage]")?.focus();
  } else {
    backstageOpener?.focus();
  }
}

document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const open = target.closest<HTMLElement>("[data-open-project]");
  if (open?.dataset.openProject) panel.open(open.dataset.openProject);
  if (target.closest("[data-open-backstage]")) setBackstage(true);
  if (target.closest("[data-close-backstage]") || target === backstage) setBackstage(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setBackstage(false);
});

// Captions stay in the tab order; focusing one brings its act on.
for (const [i, section] of sections.entries()) {
  section.addEventListener("focusin", () => {
    if (!captions[i].classList.contains("is-lit")) section.scrollIntoView();
  });
}

function scrollToHash(): void {
  if (window.location.hash.length < 2) return;
  document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
}

function showWithoutStage(): void {
  page.classList.add("no-stage");
  scrollToHash();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) if (entry.isIntersecting) navigation.setActive(entry.target.id);
    },
    { rootMargin: "-45% 0px" },
  );
  for (const section of sections) observer.observe(section);
}

async function raiseTheatre(): Promise<void> {
  const { Stage, captionAct } = await import("../theatre/stage");
  // Lettering on the scenery is painted with the site's own faces.
  await Promise.all([
    document.fonts.load('600 80px "Fraunces"'),
    document.fonts.load('600 40px "Outfit"'),
    document.fonts.load('500 40px "Outfit"'),
    document.fonts.load('400 40px "Outfit"'),
  ]).catch(() => undefined);
  scrollToHash();

  let lit = -1;
  let changing = false;
  const stage = new Stage({
    canvas: app!.querySelector<HTMLCanvasElement>(".stage-canvas")!,
    veil: app!.querySelector<HTMLElement>(".veil")!,
    sections,
    cards: placards,
    still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    onPick: (project) => panel.open(project),
    onMoment: (moment) => {
      const act = captionAct(moment) ?? -1;
      if (act !== lit) {
        captions.forEach((caption, i) => caption.classList.toggle("is-lit", i === act));
        if (act >= 0) navigation.setActive(ACTS[act].id);
        lit = act;
      }
      const inChange = act === -1;
      if (inChange !== changing) {
        cueLight.classList.toggle("is-on", inChange);
        changing = inChange;
      }
    },
  });
  await stage.whenReady();
  page.classList.add("has-stage");
  stage.start();

  if (import.meta.env.DEV) Object.assign(window, { stage });
}

raiseTheatre()
  .catch((error: unknown) => {
    console.warn("The stage could not be built; showing the programme instead.", error);
    showWithoutStage();
  })
  .finally(() => dismissLoader(loader));

window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => {
  window.location.reload();
});
