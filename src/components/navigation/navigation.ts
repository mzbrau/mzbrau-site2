import "./navigation.css";

const labels: Record<string, string> = {
  opening: "Opening",
  fig: "Fig",
  timetrove: "TimeTrove",
  gitdelta: "GitDelta",
  "actions-insights": "Actions Insights",
  listpilot: "ListPilot",
  notey: "Notey",
  finale: "Finale",
};

export function mountNavigation(sceneIds: string[]): { setActive: (id: string) => void } {
  const nav = document.createElement("nav");
  nav.className = "scene-nav";
  nav.setAttribute("aria-label", "Scenes");
  nav.innerHTML = sceneIds
    .map(
      (id) =>
        `<a href="#${id}" data-nav="${id}"><span class="nav-label">${labels[id] ?? id}</span></a>`,
    )
    .join("");
  document.body.append(nav);
  const links = [...nav.querySelectorAll<HTMLAnchorElement>("a")];

  return {
    setActive(id: string) {
      for (const link of links) {
        if (link.dataset.nav === id) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      }
    },
  };
}
