
import { getAi } from "./aiService";
// FIX: Import Modality for image generation configuration
import { Modality } from "@google/genai";

export const generateAvatarImage = async (prompt: string): Promise<string> => {
  const ai = getAi();
  const finalPrompt = `
Create an ultra-photorealistic full body shot of a person that looks exactly like a real human photograph, not CGI or 3D render.

**Description:** ${prompt}

**CRITICAL RULES:**
1. The final result must look like a professional portrait photo taken with a real camera, indistinguishable from reality.
2. Use commercial photography style: Canon EOS R5, 85mm lens, f/1.8, ISO 100, natural depth of field, realistic lighting with soft shadows, visible skin pores, lifelike reflections in the eyes.
3. Resolution must be ultra-detailed, 8K, with clean and sharp focus, and cinematic color grading.
4. The image must look 100% like a real human, not a 3D render, cartoon, or animation.
5. No text, no logos, no watermarks.
`;

  const response916 = await ai.models.generateImages({
      model: 'imagen-4.0-generate-001',
      prompt: finalPrompt,
      config: {
        numberOfImages: 1,
        outputMimeType: 'image/jpeg',
        aspectRatio: '9:16',
      },
    });

  return response916.generatedImages[0].image.imageBytes;
};
