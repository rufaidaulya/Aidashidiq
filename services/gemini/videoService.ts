import { VeoModel, AspectRatio, Resolution, ServiceMode } from "../../types";

// Helper function to convert base64 string to a Blob
function base64ToBlob(base64: string, mimeType: string): Blob {
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
}

interface GenerateVideoParams {
    apiKey: string;
    prompt: string;
    model: VeoModel;
    aspectRatio: AspectRatio;
    resolution: Resolution;
    serviceMode: ServiceMode;
    imageBase64?: string;
    mimeType?: string;
}

export const generateVideo = async ({
    apiKey,
    prompt,
    model,
    aspectRatio,
    resolution,
    serviceMode,
    imageBase64,
    mimeType,
}: GenerateVideoParams): Promise<string> => {
    const url = "https://api.geminigen.ai/uapi/v1/video-gen/veo";
    const headers = { "x-api-key": apiKey };

    const formData = new FormData();
    formData.append("prompt", prompt);
    formData.append("model", model);
    formData.append("resolution", resolution);
    formData.append("aspect_ratio", aspectRatio);
    formData.append("service_mode", serviceMode);
    
    // The Geminigen.ai API has a fixed duration of 8s for VEO models
    // formData.append("duration", "8");

    if (imageBase64 && mimeType) {
        const imageBlob = base64ToBlob(imageBase64, mimeType);
        formData.append("files", imageBlob, 'reference_image.jpg');
    }

    const response = await fetch(url, {
        method: 'POST',
        headers,
        body: formData,
    });

    const result = await response.json();

    if (!response.ok || result.status === 3) { // status 3 is 'failed'
        throw new Error(result.error_message || `API Error: ${response.statusText}`);
    }

    if (result.status === 2 && result.generate_result) { // status 2 is 'completed'
        return result.generate_result;
    } else if (result.status === 1) { // status 1 is 'processing'
        // This API doesn't seem to have a documented polling mechanism.
        // We will treat this as a long-running request that should have resolved.
        // For now, we'll indicate failure if it doesn't complete in the request time.
        throw new Error("API returned 'processing' status without completing. The video may be generating in the background on Geminigen.ai, but the app cannot track it.");
    }

    console.error("Unexpected API response:", result);
    throw new Error("Unexpected API response structure from Geminigen.ai.");
};