import "./loading-screen.css";

export function mountLoader(): HTMLElement {
  const loader = document.createElement("div");
  loader.className = "loader";
  loader.setAttribute("role", "status");
  loader.setAttribute("aria-live", "polite");
  loader.innerHTML = `<div class="loader-mark" aria-hidden="true"></div><p>House lights</p>`;
  document.body.append(loader);
  return loader;
}

export function dismissLoader(loader: HTMLElement): void {
  loader.classList.add("is-done");
  window.setTimeout(() => loader.remove(), 600);
}
