/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { GoogleGenAI } from "@google/genai";

// --- DOM Elements ---
const form = document.getElementById('prompt-form') as HTMLFormElement | null;
const resultSection = document.getElementById('result-section') as HTMLDivElement | null;
const promptFrTextarea = document.getElementById('prompt-fr') as HTMLTextAreaElement | null;
const promptEnTextarea = document.getElementById('prompt-en') as HTMLTextAreaElement | null;
const feedback = document.getElementById('copy-feedback') as HTMLDivElement | null;
const submitButton = document.getElementById('submit-button') as HTMLButtonElement | null;
const buttonText = document.getElementById('button-text') as HTMLSpanElement | null;
const loader = document.getElementById('loader') as HTMLDivElement | null;
const imagePlaceholder = document.getElementById('image-placeholder') as HTMLDivElement | null;
const generatedImage = document.getElementById('generated-image') as HTMLImageElement | null;
const generateImageButton = document.getElementById('generate-image-button') as HTMLButtonElement | null;
const generateImageButtonText = document.getElementById('generate-image-button-text') as HTMLSpanElement | null;
const generateImageLoader = document.getElementById('generate-image-loader') as HTMLDivElement | null;


// --- Gemini API Initialization ---
let ai: GoogleGenAI;
try {
    ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
} catch (error) {
    console.error("Failed to initialize GoogleGenAI:", error);
    if (imagePlaceholder) {
        imagePlaceholder.innerHTML = `<p class="text-red-400 text-center p-4">Erreur: La clé API n'a pas pu être initialisée. Veuillez vérifier la configuration.</p>`;
    }
    submitButton?.setAttribute('disabled', 'true');
}


/**
 * Copies the text from a textarea to the clipboard.
 * @param elementId The ID of the textarea element.
 */
function copyToClipboard(elementId: string) {
    const textarea = document.getElementById(elementId) as HTMLTextAreaElement | null;
    if (!textarea || !textarea.value) return;

    navigator.clipboard.writeText(textarea.value).then(() => {
        if (feedback) {
            feedback.style.opacity = '1';
            setTimeout(() => {
                feedback.style.opacity = '0';
            }, 2000);
        }
    }).catch(err => {
        console.error('Failed to copy text: ', err);
    });
}

/**
 * Toggles the loading state of the main prompt generation button.
 * @param isLoading Whether the app is in a loading state.
 */
function setLoading(isLoading: boolean) {
    if (!submitButton || !loader || !buttonText) return;

    if (isLoading) {
        submitButton.setAttribute('disabled', 'true');
        loader.classList.remove('hidden');
        buttonText.textContent = 'Génération...';
    } else {
        submitButton.removeAttribute('disabled');
        loader.classList.add('hidden');
        buttonText.textContent = "Générer les Prompts";
    }
}

/**
 * Toggles the loading state of the image generation button.
 * @param isLoading Whether the app is in a loading state.
 */
function setImageLoading(isLoading: boolean) {
    if (!generateImageButton || !generateImageLoader || !generateImageButtonText) return;

    if (isLoading) {
        generateImageButton.setAttribute('disabled', 'true');
        generateImageLoader.classList.remove('hidden');
        generateImageButtonText.textContent = 'Génération en cours...';
    } else {
        generateImageButton.removeAttribute('disabled');
        generateImageLoader.classList.add('hidden');
        generateImageButtonText.textContent = "Lancer la Génération d'Image";
    }
}


/**
 * Displays an error message in the image placeholder.
 * @param message The error message to display.
 */
function displayError(message: string) {
    if (!imagePlaceholder || !generatedImage) return;
    imagePlaceholder.innerHTML = `<p class="text-red-400 text-center p-4">${message}</p>`;
    imagePlaceholder.classList.remove('hidden');
    generatedImage.classList.add('hidden');
}


if (form && ai) {
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        setLoading(true);

        if (generateImageButton) generateImageButton.classList.add('hidden');
        if (imagePlaceholder && generatedImage) {
             imagePlaceholder.classList.remove('hidden');
             imagePlaceholder.innerHTML = `<p class="text-gray-400">L'image apparaîtra ici...</p>`;
             generatedImage.classList.add('hidden');
             generatedImage.src = '';
        }

        const formData = new FormData(form);
        const data: { [key: string]: string } = Object.fromEntries(formData.entries() as any);

        // --- 1. Build French Prompt ---
        const frParts = [];
        if (data.sujet) frParts.push(data.sujet);
        if (data.environnement) frParts.push(`dans ${data.environnement}`);
        const stylePartsFr = [];
        if (data.medium) stylePartsFr.push(data.medium);
        if (data.artiste) stylePartsFr.push(`dans le style de ${data.artiste}`);
        if (stylePartsFr.length > 0) frParts.push(stylePartsFr.join(', '));
        if (data.eclairage) frParts.push(`éclairé par ${data.eclairage}`);
        if (data.details) frParts.push(data.details);
        if (data.cadrage) frParts.push(`en ${data.cadrage}`);
        if (data.ambiance) frParts.push(`avec une ambiance ${data.ambiance}`);

        let finalPromptFr = frParts.join(', ').replace(/, ,/g, ',').trim();
        if (finalPromptFr) {
            if (!/[.!?]$/.test(finalPromptFr)) finalPromptFr += '.';
            finalPromptFr = finalPromptFr.charAt(0).toUpperCase() + finalPromptFr.slice(1);
        } else {
            displayError("Veuillez remplir au moins un champ pour générer un prompt.");
            setLoading(false);
            return;
        }
        
        if (promptFrTextarea) promptFrTextarea.value = finalPromptFr;
        if (promptEnTextarea) promptEnTextarea.value = ''; // Clear previous english prompt
        
        if (resultSection) {
            resultSection.classList.remove('hidden');
            resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        try {
            // --- 2. Translate to English using Gemini ---
            const translateResponse = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: `Translate the following creative image prompt to English. Be concise and direct, suitable for an AI image generator. Do not add any extra text or explanations. Text to translate: "${finalPromptFr}"`,
            });
            const englishPrompt = translateResponse.text;
            if (promptEnTextarea) promptEnTextarea.value = englishPrompt;

            if (generateImageButton) generateImageButton.classList.remove('hidden');

        } catch (error) {
            console.error("Gemini API error (translation):", error);
            displayError("Une erreur est survenue lors de la traduction du prompt. Veuillez réessayer.");
        } finally {
            setLoading(false);
        }
    });
}

if (generateImageButton && ai) {
    generateImageButton.addEventListener('click', async () => {
        if (!promptEnTextarea || !promptEnTextarea.value) {
            displayError("Le prompt anglais est vide. Impossible de générer l'image.");
            return;
        }
        setImageLoading(true);

        if (imagePlaceholder && generatedImage) {
            imagePlaceholder.innerHTML = `<p class="text-gray-400">Génération de l'image en cours...</p>`;
            imagePlaceholder.classList.remove('hidden');
            generatedImage.classList.add('hidden');
        }
        
        const englishPrompt = promptEnTextarea.value;
        try {
            // --- Generate Image using Gemini ---
            const imageResponse = await ai.models.generateImages({
                model: 'imagen-3.0-generate-002',
                prompt: englishPrompt,
                config: {
                  numberOfImages: 1,
                  outputMimeType: 'image/png',
                },
            });
            
            const base64ImageBytes = imageResponse.generatedImages[0].image.imageBytes;
            const imageUrl = `data:image/png;base64,${base64ImageBytes}`;

            if (generatedImage && imagePlaceholder) {
                generatedImage.src = imageUrl;
                generatedImage.classList.remove('hidden');
                imagePlaceholder.classList.add('hidden');
            }

        } catch (error) {
            console.error("Gemini API error (image generation):", error);
            displayError("Une erreur est survenue lors de la génération de l'image. Veuillez réessayer.");
        } finally {
            setImageLoading(false);
        }
    });
}


document.querySelectorAll('.copy-button').forEach(button => {
    button.addEventListener('click', (event) => {
        const target = event.currentTarget as HTMLButtonElement;
        const targetId = target.dataset.copyTarget;
        if (targetId) {
            copyToClipboard(targetId);
        }
    });
});