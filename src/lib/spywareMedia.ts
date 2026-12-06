export const PRESET_SPYWARE_VIDEO_URL =
  '/assets/aistudio/Messenger_creation_234D2FB7-6240-4288-94E6-DDAA22FEA3FA_86934c53.mp4';

let customUploadedVideoUrl = '';

export function setCustomSpywareVideoUrl(url: string): void {
  customUploadedVideoUrl = url;
}

export function getCustomSpywareVideoUrl(): string {
  return customUploadedVideoUrl;
}

export function resolveSpywareVideoUrl(preferPreset = false): string {
  if (preferPreset) return PRESET_SPYWARE_VIDEO_URL;
  return customUploadedVideoUrl || PRESET_SPYWARE_VIDEO_URL;
}
