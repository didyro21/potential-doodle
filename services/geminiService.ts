
import { GoogleGenAI } from "@google/genai";

const IMAGE_MODEL = 'gemini-2.5-flash-image';
const VISION_MODEL = 'gemini-3-flash-preview';

/**
 * PASS 1: The "Identity Guard" Audit
 * Forces a rigid count and coordinate mapping.
 */
const ANALYSIS_PROMPT = `
  STRICT VISUAL AUDIT TASK:
  1. Identify every unique medal in the source image.
  2. PROVIDE AN EXACT COUNT.
  3. LIST THE COORDINATES: Describe their relative positions (e.g., "Top left", "Center-right").
  4. IDENTIFY EMPTY SPACE: Explicitly note if there are gaps or empty regions in the grid.
  
  RULES:
  - DO NOT count UI boxes, gray squares, or Steam text.
  - ONLY identify the physical medallions.
  - Be extremely precise. If there are 7 medals, say EXACTLY 7.
`;

/**
 * PASS 2: Coordinate-Locked Generation
 */
const GENERATION_PROMPT = (manifest: string) => `
  STRICT 1:1 REPRODUCTION TASK:
  I have provided an ORIGINAL SOURCE image. 
  
  TASK:
  Render a cinematic masterpiece version of the EXACT medals in the SOURCE.
  
  STRICT CONSTRAINTS:
  1. QUANTITY LOCK: The manifest counts exactly ${manifest.split('COUNT:')[1]?.split('\n')[0]?.trim() || 'the items'} in the source. Render ONLY that many.
  2. NO FILLER: Do not add medals to fill the frame. If the source has empty space, the render MUST have empty space. 
  3. POSITION LOCK: Place each item in the exact spatial location identified in the manifest.
  4. NO HALLUCINATIONS: Do not "invent" new icons or designs. If you add an extra medal, you fail.
  5. STYLE: Museum-grade navy blue velvet background, dramatic directional spotlighting, realistic physical metallic textures.
  
  NEG PROMPT: No inventory boxes, no gray grids, no text labels, no extra medals, no fake decorations.
`;

/**
 * PASS 3: The "Security Sweep" Verification
 */
const VERIFICATION_PROMPT = `
  Compare the ORIGINAL SOURCE against the AI RENDER.
  
  AUDIT CHECKLIST:
  1. COUNTS: Does the Render have MORE medals than the Source? (Hallucination check).
  2. IDENTITY: Is every icon in the Render a faithful recreation of one in the Source?
  3. GAPS: Are the empty spaces from the Source preserved in the Render?
  
  If the AI added any "Bonus" or "Filler" medals that weren't there, list them for deletion.
  
  Output "VERIFIED PERFECT" ONLY if the mapping is 1:1.
  Otherwise, list "HALLUCINATED IMPOSTERS" to delete.
`;

export async function processImageTransformation(
  userPrompt: string,
  base64Image: string,
  onStageChange?: (stage: 'analyzing' | 'rendering' | 'verifying') => void
): Promise<{ imageUrl: string; textResponse?: string }> {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key is missing.");

  const ai = new GoogleGenAI({ apiKey });
  
  const match = base64Image.match(/^data:(image\/[a-zA-Z]+);base64,(.+)$/);
  if (!match) throw new Error("Invalid image format.");

  const mimeType = match[1];
  const data = match[2];
  const sourcePart = { inlineData: { data, mimeType } };

  // --- PASS 1: Inventory Mapping ---
  onStageChange?.('analyzing');
  const analysis = await ai.models.generateContent({
    model: VISION_MODEL,
    contents: [{
      parts: [sourcePart, { text: ANALYSIS_PROMPT }],
    }],
  });
  const manifest = analysis.text || "A specific collection of medals.";

  // --- PASS 2: Rendering with Strict Masking instructions ---
  onStageChange?.('rendering');
  const pass2 = await ai.models.generateContent({
    model: IMAGE_MODEL,
    contents: [{
      parts: [
        { text: "STRICT REFERENCE - USE ONLY CONTENT FROM THIS IMAGE:" },
        sourcePart,
        { text: GENERATION_PROMPT(manifest) + (userPrompt ? `\nUser Notes: ${userPrompt}` : "") },
      ],
    }],
  });

  let draftData = "";
  if (pass2.candidates?.[0]?.content?.parts) {
    for (const part of pass2.candidates[0].content.parts) {
      if (part.inlineData) draftData = part.inlineData.data;
    }
  }
  if (!draftData) throw new Error("Render failed.");

  const draftPart = { inlineData: { data: draftData, mimeType: 'image/png' } };

  // --- PASS 3: Hallucination Filter ---
  onStageChange?.('verifying');
  const verification = await ai.models.generateContent({
    model: VISION_MODEL,
    contents: [{
      parts: [
        { text: "GROUND TRUTH SOURCE:" }, sourcePart,
        { text: "AI GENERATED RENDER:" }, draftPart,
        { text: VERIFICATION_PROMPT }
      ],
    }],
  });

  const verifyReport = verification.text || "";

  if (verifyReport.includes("VERIFIED PERFECT")) {
    return { imageUrl: `data:image/png;base64,${draftData}`, textResponse: "SUCCESS" };
  }

  // --- PASS 4: Surgical Removal of Imposters ---
  const pass3 = await ai.models.generateContent({
    model: IMAGE_MODEL,
    contents: [{
      parts: [
        { text: "STRICT SOURCE REFERENCE:" }, sourcePart,
        { text: "DRAFT WITH HALLUCINATIONS:" }, draftPart,
        { text: `CRITICAL ACTION REQUIRED: Your last render added fake medals.\n${verifyReport}\n\nTASK: DELETE every imposter medal immediately. Only keep what is in the source. Maintain the velvet museum style.` },
      ],
    }],
  });

  let finalData = "";
  if (pass3.candidates?.[0]?.content?.parts) {
    for (const part of pass3.candidates[0].content.parts) {
      if (part.inlineData) {
        finalData = `data:image/png;base64,${part.inlineData.data}`;
      }
    }
  }

  return { 
    imageUrl: finalData || `data:image/png;base64,${draftData}`, 
    textResponse: `Security Guard Log:\n${verifyReport}` 
  };
}
