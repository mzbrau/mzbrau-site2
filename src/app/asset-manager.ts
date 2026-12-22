const warmed = new Set<string>();

export function warmImages(urls: string[]): void {
  for (const url of urls) {
    if (warmed.has(url)) continue;
    warmed.add(url);
    const image = new Image();
    image.decoding = "async";
    image.src = url;
  }
}

export function warmWhenNear(element: Element, urls: string[]): () => void {
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        warmImages(urls);
        observer.disconnect();
      }
    },
    { rootMargin: "80% 0px" },
  );
  observer.observe(element);
  return () => observer.disconnect();
}
