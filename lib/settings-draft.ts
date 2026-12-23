/** Compare the values sent by the form, not the transient touched markers used by the segment PATCH. */
export function settingsFormSnapshot(form: HTMLFormElement): string {
  return JSON.stringify(Array.from(new FormData(form).entries()).filter(([name]) => name !== "segmentTouched" && name !== "modulesPayload"));
}
