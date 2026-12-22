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

export function mountNavigation(sceneIds: string[]): {
  setActive: (id: string) => void;
  destroy: () => void;
} {
  const nav = document.createElement("nav");
  nav.className = "scene-nav";
  nav.setAttribute("aria-label", "Scenes");
  nav.innerHTML = sceneIds
    .map(
      (id) =>
        `<a href="#${id}" data-nav="${id}"><span class="nav-label">${labels[id] ?? id}</span></a>`,
    )
    .join("");

  const home = document.createElement("a");
  home.className = "btn top-return";
  home.href = "#opening";
  home.textContent = "Return to opening";

  document.body.append(nav, home);

  const links = [...nav.querySelectorAll<HTMLAnchorElement>("a")];

  const onScroll = () => {
    home.classList.toggle("is-visible", window.scrollY > window.innerHeight * 0.8);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  return {
    setActive(id: string) {
      for (const link of links) {
        const current = link.dataset.nav === id;
        if (current) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      }
    },
    destroy() {
      window.removeEventListener("scroll", onScroll);
      nav.remove();
      home.remove();
    },
  };
}
