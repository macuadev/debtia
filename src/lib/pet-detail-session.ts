export const PET_DETAIL_STUDIO_EVENT = "debtia:pet-detail-studio";

let detailStudioOpen = false;

export function isPetDetailStudioOpen() {
  return detailStudioOpen;
}

export function setPetDetailStudioOpen(open: boolean) {
  if (detailStudioOpen === open) return;
  detailStudioOpen = open;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PET_DETAIL_STUDIO_EVENT));
  }
}
