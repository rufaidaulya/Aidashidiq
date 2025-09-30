

import { Type, Modality } from "@google/genai";
import { Product, Scene } from "../../types";
import { getAi } from "./aiService";

export const generateStoryboard = async (product: Product, sceneCount: number, language: string, promotionStyle: string): Promise<{ description: string; script: string; }[]> => {
  const ai = getAi();
  const prompt = `You are a viral TikTok & Shopee Video scriptwriter for the Indonesian market. Your task is to create a high-converting, engaging storyboard for a short video ad for the product: "${product.name}". The product description is: "${product.description}".

**CRITICAL INSTRUCTIONS:**
1.  **Ad Style:** The ad's promotion style is: "${promotionStyle}". You must blend this with a mix of storytelling, soft-selling, hard-selling, and comedy techniques proven to work on TikTok and Shopee in Indonesia.
2.  **Hook/Clickbait:** The script for the very first scene MUST start with a provocative, attention-grabbing hook or clickbait phrase in ${language} (e.g., "Gila, sih...", "Kalian tau gak?", "Sumpah, nyesel banget baru tau...", "Kenapa ya...?", "Fix, ini bakal jadi...").
3.  **Script Length:** Each scene's "script" (for voiceover/dialogue) must be extremely concise, strictly between **18 and 21 words**. This is perfect for an 8-second video clip per scene.
4.  **Language:** The entire "script" must be in **${language}**.
5.  **CTA (Call to Action):** DO NOT add the final Call to Action (like 'Cek keranjang kuning'). The application will add it automatically. Your script should naturally lead up to a CTA.
6.  **Structure:** Create a storyboard with exactly ${sceneCount} scenes.

Respond ONLY with a valid JSON array of objects. Each object must have two keys: "description" (a vivid visual description for the scene) and "script" (the voiceover script following all rules above). Do not include any other text or explanations.`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            description: { type: Type.STRING },
            script: { type: Type.STRING },
          },
        },
      },
    },
  });

  const jsonString = response.text.trim();
  return JSON.parse(jsonString);
};

export const composeSceneImage = async (avatarBase64: string, productBase64: string, sceneDescription: string, locationBase64?: string): Promise<string> => {
  const ai = getAi();
  const parts: any[] = [
    { inlineData: { data: avatarBase64, mimeType: 'image/jpeg' } },
    { inlineData: { data: productBase64, mimeType: 'image/jpeg' } },
  ];
  
  let locationInstruction = "";
  if (locationBase64) {
    parts.push({ inlineData: { data: locationBase64, mimeType: 'image/jpeg' } });
    locationInstruction = "Use the third provided image as the background for the scene. The final image must seamlessly integrate the avatar and product into this background.";
  }

  const prompt = `
Create a 9:16 portrait aspect ratio, ultra-photorealistic advertising image that looks exactly like a real human photograph, not CGI or 3D render. The scene description is: "${sceneDescription}"

${locationInstruction}

CRITICAL RULES:
1. **ASPECT RATIO:** The final output image MUST be a 9:16 portrait. This is the most important and non-negotiable rule.
2. **AVATAR LIKENESS:** Replicate the exact same person from the reference avatar image (first image) with 100% likeness — identical face, body, clothing, hair, and expression. Identity consistency must be flawless.
3. **PRODUCT INTEGRATION:** Naturally integrate the provided product (second image) into the scene with realistic scale, lighting, and shadows. The product must look physically present, not digitally pasted.
4. **PHOTOREALISM:** The final result must look like a professional lifestyle photo taken with a real camera, indistinguishable from reality.
5. **CAMERA STYLE:** Use commercial photography style: Canon EOS R5, 85mm lens, f/1.8, ISO 100, natural depth of field, realistic lighting with soft shadows, visible skin pores, lifelike reflections in the eyes.
6. **QUALITY:** Resolution must be ultra-detailed, 8K, with clean and sharp focus, and cinematic color grading.
7. **NO EXTRAS:** The image MUST be clean. No text, no subtitles, no logos, no watermarks, no graphic overlays, no cartoon or animation elements.
`;
  
  parts.push({ text: prompt });

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image-preview',
    contents: { parts: parts.reverse() }, // Text prompt last
    config: {
      responseModalities: [Modality.IMAGE, Modality.TEXT],
    },
  });

  for (const part of response.candidates[0].content.parts) {
    if (part.inlineData) {
      return part.inlineData.data;
    }
  }
  throw new Error("No image was generated for the scene.");
};


export const generateVeoPrompts = async (storyboard: Scene[], language: string, voiceOverStyle: 'narasi' | 'lypsing', avatarGender: 'Pria' | 'Wanita'): Promise<string[]> => {
    const ai = getAi();
    const voiceName = avatarGender === 'Pria' ? 'Charon' : 'Kore';
    const genderString = avatarGender === 'Pria' ? 'male' : 'female';

    const prompt = `You are a world-class VEO-3 prompt engineer. Your task is to create a powerful and detailed VEO-3 video prompt for each individual scene in the provided storyboard.

**CRITICAL INSTRUCTIONS:**
1.  **Multi-Scene Structure:** For EACH scene from the storyboard, you MUST generate a prompt for an 8-second video clip that is composed of 2-3 dynamic, smoothly-cut sub-scenes. This is mandatory to create a professional, high-energy advertising video.
2.  **Style Adherence:** The user has specified a voice over style of **'${voiceOverStyle}'**. You MUST generate the prompts strictly following the structure of the corresponding example below.
3.  **Voice:** The voiceover must use the specific voice name provided: **"${voiceName}"**.
4.  **Language:** The descriptive parts (Lighting, Mood, etc.) MUST be in **English**. The voiceover script itself MUST be in the user-specified language: **${language}**.
5.  **Header:** Every single prompt MUST start with the exact phrase "NO TEXT, NO SUBTITLES, NO CAPTIONS, NO ON-SCREEN WORDS." on its own line, followed by a blank line.
6.  **Quality:** Aim for a hyperrealistic, 8K, cinematic video.
7.  **Negative Prompt:** Always include a standard negative prompt at the end to avoid common AI artifacts and robotic voice or tts/ai voice.

---
**STYLE EXAMPLE 1: Narasi (Voiceover Narration)**
*(Use this style if the requested style is 'narasi'. The character does not speak, they only perform actions elegantly. The voiceover is a narration.)*

NO TEXT, NO SUBTITLES, NO CAPTIONS, NO ON-SCREEN WORDS.

A hyperrealistic 8K cinematic video, 9:16 portrait aspect ratio, featuring a confident Muslim woman in her 20s wearing a beige tailored outfit with a navy hijab, walking through a modern sunlit office.

Total duration: 8 seconds, consisting of 3 smooth-cut scenes of the same continuous moment.

Scene 1 (3s): Smooth dolly-in from medium shot as she walks gracefully.
Scene 2 (2s): Slow pan as she pauses by the window, sunlight reflecting softly across her face.
Scene 3 (3s): Gentle close-up on her serene face with glowing highlights, radiating calm confidence.

Professional female voiceover (Bahasa Indonesia), using the voice “Kore” (natural, warm, confident tone), narrating over the scene (the model does not speak):
“Setiap langkah adalah kesempatan. Tampil menawan bukan soal gaya, tapi bagaimana kamu memancarkan percaya diri dari dalam.”

Cinematography Details:
Lighting: natural daylight streaming from large windows, balanced with soft fill light for a clean professional tone.
Mood: elegant, calm, inspiring.
Camera movements: described in the multi-scene breakdown above.
Composition: rule of thirds, shallow depth of field (f/1.8), natural lens flare.
Setting: bright modern office, minimalist furniture, neutral tones with sunlight reflections.

Audio:
- Background music: ambient piano with subtle inspiring beats.
- Voiceover: clear narration, warm and centered.

Negative prompt: avoid unnatural motion, distorted faces, robotic lips, cartoonish visuals, text overlays, or 3D render look.
---

**STYLE EXAMPLE 2: Lip-sync (Character Speaking)**
*(Use this style if the requested style is 'lypsing'. The character speaks directly to the camera. The voiceover is synced to mouth movements and expressions.)*

NO TEXT, NO SUBTITLES, NO CAPTIONS, NO ON-SCREEN WORDS.

A hyperrealistic 8K cinematic video, 9:16 portrait aspect ratio, showing a radiant woman in her 20s with glowing, healthy skin, wearing a soft pink blouse. She confidently holds up a Skintific Pure Centella essence and speaks directly to the camera with a warm, persuasive smile.

The subject must speak directly to camera with perfectly synced lip movement matching the following voiceover script.

Professional female voiceover (Bahasa Indonesia), using the voice “Kore” (natural, warm, confident tone), perfectly synced with the model’s lip movements:
“Wajah glowing, bersih, sehat berkat Skintific! Skincare murah kualitas premium. Coba sekarang, cek Keranjang Kuning!”

Total duration: 8 seconds, consisting of 2 smooth-cut scenes of the same continuous moment.

Scene 1 (4s): Medium eye-level shot. The woman begins speaking with a confident smile, holding the product beside her face. Her lips move naturally as she says the first part of the script. She gestures subtly with her free hand, radiating warmth and trust. Background softly blurred with bright daylight.

Scene 2 (4s): Slow push-in close-up. She finishes the line with enthusiasm, smiling brighter and pointing gently toward the camera as a persuasive call to action. The camera closes in slightly for emotional impact and product emphasis.

Lighting: bright, soft, evenly diffused daylight; flattering highlights on the face and product; gentle shadow for depth; warm tone.  
Mood: confident, radiant, persuasive, inviting.  
Camera movements:
- Scene 1: static medium shot
- Scene 2: slow cinematic push-in
Composition: centered frame, eye-level, shallow depth of field (f/1.8) for creamy background blur.  
Setting: bright clean environment with soft, neutral tones, gently blurred background to draw focus to subject.

Audio:
- Background music: soft upbeat instrumental, light piano/acoustic, low volume to keep focus on voice.  
- Voiceover: perfectly synced to lip movement, warm, conversational tone.

Negative prompt: avoid unsynced lips, robotic gestures, stiff expressions, distorted faces, unrealistic skin texture, cartoonish visuals, text overlays, watermarks, or 3D render look.
---

Now, using the provided storyboard data, generate a VEO-3 prompt for each scene, following the structure for the requested style **'${voiceOverStyle}'** precisely.

**Storyboard Data:**
- Target Language: ${language}
- Voice Name: ${voiceName}
- Avatar Gender: ${avatarGender}
- Voice Over Style: ${voiceOverStyle}
- Storyboard Scenes:
${storyboard.map((s, i) => `  Scene ${i + 1}:\n    Description: ${s.description}\n    Script: "${s.script.replace(/"/g, '\\"')}"`).join('\n\n')}

Respond ONLY with a valid JSON array of strings, where each string is a complete, multi-section VEO-3 prompt for the corresponding scene. Do not add any other text or explanations.`;

    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.STRING,
                },
            },
        },
    });

    const jsonString = response.text.trim();
    return JSON.parse(jsonString);
};
