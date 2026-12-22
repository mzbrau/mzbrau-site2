import { projectById, type Project } from "../../data/projects";
import { warmImages } from "../../app/asset-manager";
import "./project-panel.css";

export class ProjectPanel {
  private backdrop: HTMLElement;
  private panel: HTMLElement;
  private lastFocus: HTMLElement | null = null;
  private openId: string | null = null;

  constructor() {
    this.backdrop = document.createElement("div");
    this.backdrop.className = "panel-backdrop";
    this.panel = document.createElement("aside");
    this.panel.className = "project-panel";
    this.panel.setAttribute("role", "dialog");
    this.panel.setAttribute("aria-modal", "true");
    this.panel.setAttribute("aria-hidden", "true");
    this.panel.hidden = true;
    this.panel.tabIndex = -1;
    document.body.append(this.backdrop, this.panel);

    this.backdrop.addEventListener("click", () => this.close());
    this.panel.addEventListener("click", (event) => {
      const target = event.target as HTMLElement;
      if (target.closest("[data-close-panel]")) this.close();
    });
    document.addEventListener("keydown", this.onKey);
  }

  open(projectId: string): void {
    const project = projectById[projectId];
    if (!project) return;
    this.lastFocus = document.activeElement as HTMLElement;
    this.openId = projectId;
    warmImages(project.screenshots.map((shot) => shot.src));
    this.panel.innerHTML = this.markup(project);
    this.panel.hidden = false;
    this.panel.setAttribute("aria-hidden", "false");
    this.panel.setAttribute("aria-labelledby", "panel-title");
    this.panel.classList.add("is-open");
    this.backdrop.classList.add("is-open");
    document.body.classList.add("panel-open");
    this.panel.focus();
  }

  close(): void {
    if (!this.openId) return;
    this.openId = null;
    this.panel.classList.remove("is-open");
    this.backdrop.classList.remove("is-open");
    this.panel.setAttribute("aria-hidden", "true");
    window.setTimeout(() => {
      if (!this.openId) this.panel.hidden = true;
    }, 380);
    document.body.classList.remove("panel-open");
    this.lastFocus?.focus();
  }

  destroy(): void {
    document.removeEventListener("keydown", this.onKey);
    this.backdrop.remove();
    this.panel.remove();
    document.body.classList.remove("panel-open");
  }

  private onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") this.close();
    if (event.key !== "Tab" || !this.openId) return;
    const focusable = [
      ...this.panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ];
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  private markup(project: Project): string {
    const github = project.githubUrl
      ? `<a class="btn" href="${project.githubUrl}" rel="noreferrer">GitHub repository</a>`
      : "";
    return `
      <header>
        <div>
          <p class="kicker">${project.kicker}</p>
          <h2 id="panel-title">${project.name}</h2>
        </div>
        <button class="btn close-panel" type="button" data-close-panel>Close</button>
      </header>
      <p>${project.description}</p>
      <div class="shots">
        ${project.screenshots
          .map(
            (shot) =>
              `<img src="${shot.src}" alt="${shot.alt}" loading="lazy" decoding="async" />`,
          )
          .join("")}
      </div>
      <h3>Why it exists</h3>
      <p>${project.motivation}</p>
      <h3>Selected features</h3>
      <ul>
        ${project.features.map((feature) => `<li>${feature}</li>`).join("")}
      </ul>
      <div class="panel-links">
        <a class="btn btn-primary" href="${project.websiteUrl}" rel="noreferrer">Live website</a>
        ${github}
      </div>
    `;
  }
}
