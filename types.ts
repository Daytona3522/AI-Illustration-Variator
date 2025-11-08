
export interface Variation {
  id: string;
  prompt: string;
  imageUrl: string;
}

export interface OriginalImage {
  file: File;
  base64: string;
  mimeType: string;
}
