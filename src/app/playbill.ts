import { profile } from "../data/profile";
import { projectById, projects } from "../data/projects";
import type { PlacardCopy } from "../theatre/house";
import { ACTS } from "../theatre/score";

const ACCENTS: Record<string, string> = {
  opening: "#f0d7a4",
  fig: "#5ee0d0",
  timetrove: "#f0ab55",
  gitdelta: "#ff9ab5",
  "actions-insights": "#8fb0ff",
  listpilot: "#ff9f6e",
  notey: "#f0d09c",
  finale: "#f0d7a4",
};

/** Scroll given to each act and to the change after it, in viewport heights. */
const SCROLL: Record<string, [act: number, change: number]> = {
  opening: [90, 130],
  finale: [340, 0],
};
const DEFAULT_SCROLL: [number, number] = [190, 130];

export const placards: PlacardCopy[] = ACTS.map(({ id }) => {
  const project = projectById[id];
  return {
    scene: project?.kicker ?? (id === "opening" ? "Tonight" : "Curtain call"),
    title: project?.name ?? (id === "opening" ? "Digital Theatre" : "Thank you"),
    accent: ACCENTS[id],
  };
});

function caption(id: string): string {
  if (id === "opening") {
    return `
      <div class="caption caption--title">
        <h1>${profile.name}</h1>
        <p class="role">${profile.role}</p>
        <p class="lede">${profile.introduction}</p>
        <a class="scroll-cue" href="#fig">Scroll to raise the curtain</a>
      </div>`;
  }
  if (id === "finale") {
    return `
      <div class="caption">
        <div>
          <p class="kicker">Curtain call</p>
          <h2>${profile.closing}</h2>
        </div>
        <div class="scene-actions">
          <a class="btn btn-primary" href="${profile.githubUrl}" rel="noreferrer">GitHub</a>
          <a class="btn" href="${profile.linkedinUrl}" rel="noreferrer">LinkedIn</a>
          <button class="btn" type="button" data-open-backstage>Backstage</button>
        </div>
      </div>`;
  }
  const project = projectById[id];
  return `
    <div class="caption">
      <div>
        <p class="kicker">${project.kicker}</p>
        <h2>${project.name}</h2>
        <p class="tagline">${project.tagline}</p>
      </div>
      <img class="caption-still" src="${project.screenshots[0].src}" alt="${project.screenshots[0].alt}" loading="lazy" />
      <div class="scene-actions">
        <button class="btn btn-primary" type="button" data-open-project="${project.id}">Programme note</button>
        <a class="btn" href="${project.websiteUrl}" rel="noreferrer">Visit project</a>
      </div>
    </div>`;
}

export function playbillMarkup(): string {
  return `
    <div class="theatre">
      <canvas class="stage-canvas" aria-hidden="true"></canvas>
      <div class="veil" aria-hidden="true"></div>
      <div class="vignette" aria-hidden="true"></div>
      <p class="cue-light" aria-hidden="true"><i></i><span>Scene change</span></p>
      <main id="performance">
        ${ACTS.map(({ id }) => {
          const [act, change] = SCROLL[id] ?? DEFAULT_SCROLL;
          return `
            <section class="act" id="${id}" style="--act-scroll:${act + change}; --scene-accent:${ACCENTS[id]}"
              data-change-share="${change / (act + change)}">
              ${caption(id)}
            </section>`;
        }).join("")}
      </main>
      ${programmeMarkup()}
      ${backstageMarkup()}
    </div>`;
}

function programmeMarkup(): string {
  return `
    <section class="programme" id="programme">
      <h2>The works, without the scenery</h2>
      <p>Jump straight to a project if you would rather skip the performance.</p>
      <ul class="programme-list">
        ${projects
          .map(
            (project) => `
          <li class="programme-item">
            <div>
              <strong>${project.name}</strong>
              <div><span>${project.tagline}</span></div>
            </div>
            <div class="scene-actions">
              <button class="btn btn-primary" type="button" data-open-project="${project.id}">Details</button>
              <a class="btn" href="${project.websiteUrl}" rel="noreferrer">Website</a>
            </div>
          </li>`,
          )
          .join("")}
      </ul>
      <p>
        <a href="${profile.githubUrl}" rel="noreferrer">GitHub</a> ·
        <a href="${profile.linkedinUrl}" rel="noreferrer">LinkedIn</a>
      </p>
    </section>`;
}

function backstageMarkup(): string {
  return `
    <div class="backstage" id="backstage" hidden>
      <div class="backstage-card" role="dialog" aria-labelledby="backstage-title" aria-modal="true">
        <h2 id="backstage-title">Backstage</h2>
        <p>The theatre is a real 3D model, built in code and drawn live in your browser. There is no video and no server behind it.</p>
        <ul>
          <li>Prompt desk: scrolling calls each cue, then the crew take the time they need</li>
          <li>Lighting: spotlights, coloured backlight and blue running lights, plotted cue by cue</li>
          <li>Machinery: wagons, a revolve, three line sets and a trap lift</li>
          <li>Follow spot: that one is yours, so move your pointer</li>
        </ul>
        <button class="btn" type="button" data-close-backstage>Return to the stage</button>
      </div>
    </div>`;
}
