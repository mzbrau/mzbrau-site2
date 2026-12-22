import "../styles/typography.css";
import "../styles/global.css";
import "../styles/responsive.css";
import { dismissLoader, mountLoader } from "../components/loading-screen/loading-screen";
import { mountNavigation } from "../components/navigation/navigation";
import { ProjectPanel } from "../components/project-panel/project-panel";
import { refreshScroll } from "./animation-manager";
import { SceneManager } from "./scene-manager";

const loader = mountLoader();
const app = document.querySelector<HTMLElement>("#app");
if (!app) {
  throw new Error("Missing #app");
}

const manager = new SceneManager();
const panel = new ProjectPanel();
manager.mount(app);
const navigation = mountNavigation(manager.sceneIds);
manager.onActive = (id) => navigation.setActive(id);

document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const open = target.closest<HTMLElement>("[data-open-project]");
  if (open?.dataset.openProject) {
    panel.open(open.dataset.openProject);
  }

  if (target.closest("[data-easter='technician']")) {
    const backstage = document.querySelector<HTMLElement>("#backstage");
    if (backstage) backstage.hidden = false;
  }

  if (target.closest("[data-close-backstage]") || target.id === "backstage") {
    const backstage = document.querySelector<HTMLElement>("#backstage");
    if (backstage) backstage.hidden = true;
  }

  if (target.closest("[data-easter='mini-stage']")) {
    panel.open("notey");
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    const backstage = document.querySelector<HTMLElement>("#backstage");
    if (backstage) backstage.hidden = true;
  }
});

window.addEventListener("load", () => {
  refreshScroll();
  dismissLoader(loader);
});

if (document.readyState === "complete") {
  dismissLoader(loader);
}

window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => {
  window.location.reload();
});
