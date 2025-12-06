import { GoogleGenAI, Type, Schema, GenerateContentResponse } from "@google/genai";
import { AspectRatio, ScriptResponse, VehicleAnalysis, SceneData } from "../types";

// --- KEY ROTATION MANAGER ---
let userApiKeys: string[] = [];
let currentKeyIndex = 0;

export const setApiKeys = (keys: string[]) => {
  userApiKeys = keys.filter(k => k.trim() !== "");
  currentKeyIndex = 0; // Reset index when keys update
};

// Helper for safe environment variable access (prevents crash on Vercel/Vite if process is undefined)
const getEnvApiKey = () => {
  try {
    return process.env.API_KEY;
  } catch {
    return undefined;
  }
};

const getClient = () => {
  // Priority: User Keys -> Env Key
  const envKey = getEnvApiKey();
  const key = userApiKeys.length > 0 
    ? userApiKeys[currentKeyIndex] 
    : envKey;

  if (!key) {
    throw new Error("No API Key available. Please add a key in settings.");
  }
  return new GoogleGenAI({ apiKey: key });
};

// Wrapper for Failover & Retry Logic
const executeWithKeyRotation = async <T>(operation: (ai: GoogleGenAI) => Promise<T>): Promise<T> => {
  const totalKeys = Math.max(userApiKeys.length, 1); 
  let attempts = 0;
  const maxRetriesPerKey = 3; 

  while (true) {
    try {
      const ai = getClient();
      return await operation(ai);
    } catch (error: any) {
      attempts++;

      // 1. Handle 503 Service Unavailable (Overloaded) / 500 Internal Error
      // We implement Exponential Backoff here
      if (error.status === 503 || error.message?.includes("503") || error.message?.includes("overloaded") || error.status === 500) {
          if (attempts <= maxRetriesPerKey) {
              const delay = Math.pow(2, attempts) * 1000; // 2s, 4s, 8s
              console.warn(`Model overloaded (503). Retrying in ${delay}ms...`);
              await new Promise(resolve => setTimeout(resolve, delay));
              continue; // Retry strictly without changing key yet
          }
      }

      // 2. Handle 429 Quota Exceeded (Rotate Key)
      const isQuotaError = error.message?.includes("429") || error.message?.includes("403") || error.status === 429;
      
      if (isQuotaError && userApiKeys.length > 1) {
        console.warn(`Key ${currentKeyIndex} failed (Quota). Rotating to next key...`);
        // Rotate Key
        currentKeyIndex = (currentKeyIndex + 1) % userApiKeys.length;
        attempts = 0; // Reset attempts for the new key
        continue; // Retry immediately with new key
      }
      
      // If we've exhausted retries or keys, or it's a different error, throw it
      throw error;
    }
  }
};

// --- API FUNCTIONS (Wrapped) ---

export const analyzeVehicle = async (
  idea: string,
  imageBase64: string | null
): Promise<VehicleAnalysis> => {
  // FALLBACK STRATEGY: Try Pro first, if Overloaded/Failed, switch to Flash.
  try {
      return await executeWithKeyRotation(async (ai) => {
        return await _internalAnalyze(ai, "gemini-3-pro-preview", idea, imageBase64);
      });
  } catch (error) {
      console.warn("Gemini 3.0 Pro failed/overloaded. Falling back to Gemini 2.5 Flash.", error);
      return await executeWithKeyRotation(async (ai) => {
        // Fallback to Flash, which is faster and more stable for simple analysis
        return await _internalAnalyze(ai, "gemini-2.5-flash", idea, imageBase64);
      });
  }
};

const _internalAnalyze = async (ai: GoogleGenAI, model: string, idea: string, imageBase64: string | null) => {
    const prompt = `
      Role: Master Automotive Restoration Engineer, Director of Photography (DOP).
      Task: Analyze the vehicle based on user idea/image to create a Restoration Plan and Cinematic Style.
      
      CORE PHILOSOPHY: "RESTORE FIRST, REPLACE LAST". 
      
      User Idea: "${idea}"

      REQUIREMENT: Return valid JSON with keys: brand, model, year, features, restorePlan, lightingMood, fullAnalysisTextEn, fullAnalysisTextVi.

      CONTENT REQUIREMENTS for 'fullAnalysisTextEn' (Markdown):
      
      1. ## Identification
         - Brand, Model, Year.

      2. ## CINEMATIC ATMOSPHERE (Lighting & Mood)
         - **Lighting Mood:** Define the specific lighting consistency for the workshop. 
           *   *Examples:* "Moody Cinematic with shaft lighting (Tyndall effect)", "Bright High-Key Commercial Studio", "Gritty Neon Cyberpunk Garage".

      3. ## ANATOMY BREAKDOWN (The Quartet)
         - **The Heart (Engine):** Type, Cooling, Transmission.
         - **The Bones (Frame):** Monocoque/Frame type.
         - **The Face (Body):** Material, Paint condition.
         - **The Cabin (Interior):** Leather/Fabric, Dashboard material, condition.

      4. ## RESTORATION PLAN (Strict Workflow)
         ### Phase A: DISASSEMBLY (Rã xe)
         - Step 1: Remove Interior (Seats, Dash) & Trim.
         - Step 2: Remove Body Panels & Glass.
         - Step 3: Remove Engine & Drivetrain.
         - Step 4: Strip Frame.

         ### Phase B: RESTORATION METHODS
         - **Frame:** Sandblast -> Powder Coat.
         - **Engine:** Vapor Blast -> Rebuild.
         - **Body:** Dent Pulling -> Paint (Original Color).
         - **Interior:** Re-stitch leather, Restore dashboard plastic, Clean carpets.

         ### Phase C: ASSEMBLY
         - Frame -> Engine -> Body -> Interior.

      'fullAnalysisTextVi' must be a faithful Vietnamese translation.
    `;

    const schema: Schema = {
      type: Type.OBJECT,
      properties: {
        brand: { type: Type.STRING },
        model: { type: Type.STRING },
        year: { type: Type.STRING },
        features: { type: Type.STRING },
        restorePlan: { type: Type.STRING },
        lightingMood: { type: Type.STRING, description: "Specific lighting instruction for image prompts" },
        fullAnalysisTextEn: { type: Type.STRING },
        fullAnalysisTextVi: { type: Type.STRING }
      },
      required: ["brand", "model", "year", "lightingMood", "fullAnalysisTextEn", "fullAnalysisTextVi"]
    };

    const parts: any[] = [{ text: prompt }];
    if (imageBase64) {
      const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
      parts.unshift({
        inlineData: {
          mimeType: 'image/png',
          data: base64Data
        }
      });
    }

    const response = await ai.models.generateContent({
      model: model,
      contents: { parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: schema
      }
    });

    if (!response.text) throw new Error("Could not analyze vehicle");
    return JSON.parse(response.text) as VehicleAnalysis;
}

// --- SEQUENTIAL BATCH GENERATION LOGIC ---

// Helper to race a promise against a timeout
const withTimeout = <T>(promise: Promise<T>, timeoutMs: number, errorMessage: string): Promise<T> => {
    let timer: any; // Use any to avoid NodeJS.Timeout error in browser env
    const timeoutPromise = new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(errorMessage)), timeoutMs);
    });
    return Promise.race([
        promise.then(val => { clearTimeout(timer); return val; }),
        timeoutPromise
    ]);
};

export const generateRestorationScript = async (
  idea: string,
  sceneCount: number,
  aspectRatio: AspectRatio,
  analysisData?: VehicleAnalysis
): Promise<ScriptResponse> => {
  return executeWithKeyRotation(async (ai) => {
    
    // 1. Calculate Batches 
    // CHANGE: Reduced from 15 to 5 to prevent timeouts and "hanging" (11 mins issue)
    const BATCH_SIZE = 5;
    const totalBatches = Math.ceil(sceneCount / BATCH_SIZE);
    
    let allScenes: SceneData[] = [];
    let cumulativeScript: Partial<ScriptResponse> = {};
    let previousContext = "Initial State: Vehicle has just arrived.";

    console.log(`Starting Sequential Generation: ${sceneCount} scenes in ${totalBatches} batches.`);

    // 2. Loop through batches
    for (let batchIdx = 0; batchIdx < totalBatches; batchIdx++) {
        const startScene = batchIdx * BATCH_SIZE + 1;
        const endScene = Math.min((batchIdx + 1) * BATCH_SIZE, sceneCount);
        
        console.log(`Generating Batch ${batchIdx + 1}/${totalBatches} (Scenes ${startScene}-${endScene})...`);

        const analysisContext = analysisData 
          ? `VEHICLE ANALYSIS: ${analysisData.brand} ${analysisData.model}. Lighting Mood: ${analysisData.lightingMood}. Plan: ${analysisData.fullAnalysisTextEn}`
          : "";

        // Determine if this is the final batch to request global prompts (Main character, etc.)
        // We only ask for global prompts in the FIRST batch to keep it simple, or re-inject them if needed.
        // For simplicity, we ask for global prompts in Batch 1, and just scenes in subsequent batches.
        
        const isFirstBatch = batchIdx === 0;

        const systemInstruction = `
          Role: Expert Automotive Film Director, Veo Prompt Engineer & Sound Designer.
          Task: Create a highly detailed "Digital Blueprint" for a restoration video (Part ${batchIdx + 1} of ${totalBatches}).
          
          ${analysisContext}

          CURRENT BATCH SCOPE: Generate Scenes ${startScene} to ${endScene} ONLY.
          PREVIOUS CONTEXT: ${previousContext}
          TOTAL VIDEO SCENES: ${sceneCount}.

          STRICT SCENE ALLOCATION (Global Plan):
          1. Step 1: Arrival (Scenes 1-${Math.floor(sceneCount * 0.1)}).
          2. Step 2-4: Core Restoration (Scenes ${Math.floor(sceneCount * 0.1) + 1}-${Math.floor(sceneCount * 0.9)}).
             - Distribute scenes strictly: Disassembly -> Restoration -> Assembly.
          3. Step 5: Test Drive (Scenes ${Math.floor(sceneCount * 0.9) + 1}-${sceneCount}).

          ---------------------------------------------------------
          CRITICAL IMPROVEMENTS (The Expert Standards):
          
          1. AUDIO SYNCHRONIZATION (Human vs Machine):
             - 'sfxDetails' is for humans (Timeline: 00:01 Clank).
             - 'veoPrompt' [AUDIO] tag is for AI Video Generators.
             - RULE: The [AUDIO] section in 'veoPrompt' MUST be a narrative summary of the 'sfxDetails'. They must match in mood and content.
             - Example: If sfxDetails says "Grinder noise", [AUDIO] must say "Loud industrial grinding sounds".

          2. SMART TOOL CONTEXT:
             - If 'toolsUsed' is defined, 'imagePrompt' MUST explicitly describe the tool and the grip.
             
          3. TIMELAPSE LOGIC:
             - If action is long (sanding, painting), set 'isTimelapse': true. Add "Time-lapse evolution" to 'veoPrompt'.

          4. CAMERA LOCK:
             - If 2+ consecutive scenes focus on the EXACT SAME part, use "LOCKED TRIPOD ANGLE" in 'cameraAngle'.

          5. ANTHROPOMETRIC SCALE:
             - Ensure realistic scale in prompts (Mechanic vs Part).
          ---------------------------------------------------------

          DIGITAL BLUEPRINT REQUIREMENTS:

          A. VEO VISUAL PROMPT - NARRATIVE STRUCTURE:
             - Create 'veoPromptEn' (English) and 'veoPromptVi' (Vietnamese).
             - FORMAT: "**[CONTEXT & START]:** ... **[ACTION & TECH]:** ... **[AUDIO]:** ... **[END]:** ..."
             - Ensure [AUDIO] matches 'sfxDetails'.

          B. TECH SPECS:
             - 'toolsUsed': Specific tools.
             - 'technicalMethod': Specific method.

          C. AUDIO ENGINEERING ('sfxDetails'):
             - Detailed timeline. (e.g., "00:00-00:03: Ratchet clicking.")

          D. STATIC ASSETS PROMPTS (Only required in Batch 1):
             - Provide global prompts (Workshop, Hero, etc) only if this is the first batch. Otherwise, they can be empty strings.

          CONSTRAINTS:
          - Output JSON Only.
          - Follow the Schema strictly.
        `;

        const schema: Schema = {
          type: Type.OBJECT,
          properties: {
            titleEn: { type: Type.STRING },
            titleVi: { type: Type.STRING },
            
            // Global Prompts (Populate mainly in Batch 1)
            mainCharacterPrompt: { type: Type.STRING },
            workshopPrompt: { type: Type.STRING },
            initialVehiclePrompt: { type: Type.STRING },
            finalVehiclePrompt: { type: Type.STRING },
            initialPartsEnginePrompt: { type: Type.STRING },
            finalPartsEnginePrompt: { type: Type.STRING },
            initialPartsFramePrompt: { type: Type.STRING },
            finalPartsFramePrompt: { type: Type.STRING },
            initialPartsBodyPrompt: { type: Type.STRING },
            finalPartsBodyPrompt: { type: Type.STRING },
            initialPartsInteriorPrompt: { type: Type.STRING },
            finalPartsInteriorPrompt: { type: Type.STRING },

            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sceneNumber: { type: Type.INTEGER },
                  phaseEn: { type: Type.STRING },
                  phaseVi: { type: Type.STRING },
                  duration: { type: Type.STRING },
                  
                  // Audio Fields
                  audioDescriptionEn: { type: Type.STRING },
                  audioDescriptionVi: { type: Type.STRING },
                  sfxDetailsEn: { type: Type.STRING, description: "Detailed SFX timeline (00:00...)" },
                  sfxDetailsVi: { type: Type.STRING },

                  // Tech Specs
                  toolsUsedEn: { type: Type.STRING },
                  toolsUsedVi: { type: Type.STRING },
                  technicalMethodEn: { type: Type.STRING },
                  technicalMethodVi: { type: Type.STRING },
                  
                  // Veo Specifics - BILINGUAL NARRATIVE
                  veoPromptEn: { type: Type.STRING, description: "Narrative including **[AUDIO]:** summary that matches sfxDetails" },
                  veoPromptVi: { type: Type.STRING },
                  
                  isTimelapse: { type: Type.BOOLEAN },
                  cameraMovementEn: { type: Type.STRING },
                  cameraMovementVi: { type: Type.STRING },

                  startFrame: {
                    type: Type.OBJECT,
                    properties: {
                      visualDescriptionEn: { type: Type.STRING },
                      visualDescriptionVi: { type: Type.STRING },
                      actionDetailsEn: { type: Type.STRING },
                      actionDetailsVi: { type: Type.STRING },
                      cameraAngleEn: { type: Type.STRING },
                      cameraAngleVi: { type: Type.STRING },
                      imagePrompt: { type: Type.STRING },
                      imageInputSource: { type: Type.STRING }
                    },
                    required: ["visualDescriptionEn", "visualDescriptionVi", "actionDetailsEn", "actionDetailsVi", "cameraAngleEn", "cameraAngleVi", "imagePrompt", "imageInputSource"]
                  },
                  endFrame: {
                    type: Type.OBJECT,
                    properties: {
                      visualDescriptionEn: { type: Type.STRING },
                      visualDescriptionVi: { type: Type.STRING },
                      imagePrompt: { type: Type.STRING }
                    },
                    required: ["visualDescriptionEn", "visualDescriptionVi", "imagePrompt"]
                  }
                },
                required: ["sceneNumber", "phaseEn", "phaseVi", "duration", "audioDescriptionEn", "audioDescriptionVi", "sfxDetailsEn", "sfxDetailsVi", "toolsUsedEn", "toolsUsedVi", "technicalMethodEn", "technicalMethodVi", "veoPromptEn", "veoPromptVi", "isTimelapse", "cameraMovementEn", "cameraMovementVi", "startFrame", "endFrame"]
              }
            }
          },
          required: ["scenes"]
        };

        // WRAP API CALL WITH TIMEOUT (90 seconds max per batch of 5)
        const apiCall = ai.models.generateContent({
          model: "gemini-3-pro-preview",
          contents: `Idea: ${idea}. Generate Batch ${batchIdx+1} (Scenes ${startScene}-${endScene}).`,
          config: {
            systemInstruction: systemInstruction,
            responseMimeType: "application/json",
            responseSchema: schema
            // Removed thinkingConfig to avoid 400 Invalid Argument / 500 errors with JSON Schema
          }
        });

        const response = await withTimeout(apiCall, 90000, "Batch generation timed out (90s limit). System overloaded.");

        if (!(response as GenerateContentResponse).text) throw new Error(`Failed to generate batch ${batchIdx + 1}`);
        const batchData = JSON.parse((response as GenerateContentResponse).text!) as ScriptResponse;

        // Merge Data
        if (isFirstBatch) {
            cumulativeScript = { ...batchData, scenes: [] }; // Initialize with global prompts from batch 1
        }
        
        if (batchData.scenes && batchData.scenes.length > 0) {
            allScenes = [...allScenes, ...batchData.scenes];
            // Update Context for next batch
            const lastScene = batchData.scenes[batchData.scenes.length - 1];
            previousContext = `Scene ${lastScene.sceneNumber} finished. Phase: ${lastScene.phaseEn}. End State: ${lastScene.endFrame.visualDescriptionEn}. Next, continue strictly from Scene ${lastScene.sceneNumber + 1}.`;
        }
    }

    // Final Assembly
    const finalResponse: ScriptResponse = {
        ...cumulativeScript as ScriptResponse,
        scenes: allScenes
    };
    
    // Sort scenes just in case
    finalResponse.scenes.sort((a, b) => a.sceneNumber - b.sceneNumber);

    return finalResponse;
  });
};

export const generateSceneImage = async (prompt: string, aspectRatio: AspectRatio): Promise<string> => {
  return executeWithKeyRotation(async (ai) => {
    if (!prompt || prompt.trim() === "") throw new Error("Prompt is required for image generation.");
    
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-image-preview',
      contents: { parts: [{ text: prompt }] },
      config: { imageConfig: { aspectRatio: aspectRatio as any, imageSize: "1K" } }
    });
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    }
    throw new Error("No image data returned from API");
  });
};

export const generateImageFromReference = async (base64Reference: string, prompt: string, aspectRatio: AspectRatio): Promise<string> => {
  return executeWithKeyRotation(async (ai) => {
    if (!prompt || prompt.trim() === "") throw new Error("Prompt is required for reference image generation.");
    
    const base64Data = base64Reference.replace(/^data:image\/\w+;base64,/, "");
    
    // Enhanced instruction for Scale and Consistency
    const enhancedPrompt = `${prompt} . Focus primarily on the action and camera angle defined in the prompt. IMPORTANT: Ensure realistic anthropometric scale (human vs object size ratio) and object consistency with the reference.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-image-preview',
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/png', data: base64Data } },
          { text: enhancedPrompt }
        ]
      },
      config: { imageConfig: { aspectRatio: aspectRatio as any, imageSize: "1K" } }
    });
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    }
    throw new Error("No image data returned from API using reference");
  });
};

export const generateInitialVehicleFromUpload = async (imageBase64: string, aspectRatio: AspectRatio): Promise<string> => {
  return executeWithKeyRotation(async (ai) => {
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const prompt = `Transform this image into a hyper-realistic, 8k restoration project photo. 1. RESIZE/CROP: Output strict aspect ratio ${aspectRatio}. Center the vehicle. 2. CONDITION: Make the vehicle look OLD, RUSTY, DUSTY, and abandoned (barn find condition). 3. IDENTITY: Keep the EXACT same brand, model, and year as the input image. 4. BACKGROUND: Simple, blurred white or garage background.`;
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-image-preview',
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/png', data: base64Data } },
          { text: prompt }
        ]
      },
      config: { imageConfig: { aspectRatio: aspectRatio as any, imageSize: "1K" } }
    });
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    }
    throw new Error("Failed to process uploaded initial vehicle image");
  });
};

export const editGeneratedImage = async (base64Image: string, editPrompt: string, aspectRatio: AspectRatio): Promise<string> => {
  return generateImageFromReference(base64Image, editPrompt, aspectRatio);
};