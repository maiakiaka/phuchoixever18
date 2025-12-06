
export enum AspectRatio {
  Square = "1:1",
  Portrait = "9:16",
  Landscape = "16:9"
}

export type SceneCount = 3 | 5 | 10 | 15 | 20 | 30 | 'custom';

export interface AppSettings {
  aspectRatio: AspectRatio;
  sceneCount: number;
  isCustomCount: boolean;
}

export interface SceneData {
  sceneNumber: number;
  phaseEn: string;
  phaseVi: string;
  startFrame: {
    visualDescriptionEn: string;
    visualDescriptionVi: string;
    actionDetailsEn: string;
    actionDetailsVi: string;
    cameraAngleEn: string; // Keep for simple display
    cameraAngleVi: string;
    imagePrompt: string;
    imageInputSource: string;
  };
  endFrame: {
    visualDescriptionEn: string;
    visualDescriptionVi: string;
    imagePrompt: string;
  };
  
  // --- VEO & TECHNICAL SPECS (Digital Blueprint) ---
  // veoPrompt: string; // DEPRECATED -> Replaced by Bilingual Narrative Prompts
  veoPromptEn: string; 
  veoPromptVi: string;
  
  isTimelapse: boolean; // NEW: Flags if the scene is a time-lapse (fast forward)
  
  toolsUsedEn: string; // e.g., "Ratchet wrench", "N/A"
  toolsUsedVi: string;
  
  technicalMethodEn: string; // e.g., "Sandblasting", "N/A"
  technicalMethodVi: string;
  
  cameraMovementEn: string; // e.g., "Slow dolly forward"
  cameraMovementVi: string;

  audioDescriptionEn: string; // General mood
  audioDescriptionVi: string;
  
  sfxDetailsEn: string; // Specific Timeline: "00:00 Clank..."
  sfxDetailsVi: string;
  
  duration: string;
  imageData?: {
    start?: string;
    end?: string;
  };
  isGeneratingImage?: {
    start?: boolean;
    end?: boolean;
  };
  
  // Legacy support for older saves
  veoPrompt?: string; 
}

export interface VehicleAnalysis {
  brand: string;
  model: string;
  year: string;
  features: string;
  restorePlan: string;
  lightingMood: string;
  fullAnalysisTextEn: string;
  fullAnalysisTextVi: string;
}

export interface ScriptResponse {
  titleEn: string;
  titleVi: string;
  
  // --- THE RESTORATION ECOSYSTEM PROMPTS ---
  mainCharacterPrompt: string;
  workshopPrompt: string;
  
  // 1. GLOBAL ANCHORS
  initialVehiclePrompt: string;
  finalVehiclePrompt: string;

  // 2. THE HEART (Engine/Powertrain)
  initialPartsEnginePrompt: string;
  finalPartsEnginePrompt: string;

  // 3. THE BONES (Frame/Chassis/Suspension)
  initialPartsFramePrompt: string;
  finalPartsFramePrompt: string;

  // 4. THE FACE (Bodywork/Exterior)
  initialPartsBodyPrompt: string;
  finalPartsBodyPrompt: string;

  // 5. THE CABIN (Interior)
  initialPartsInteriorPrompt: string;
  finalPartsInteriorPrompt: string;
  
  scenes: SceneData[];
  
  vehicleAnalysis?: VehicleAnalysis;

  // Header Images Data (12 Images Total)
  headerImages?: {
    mainCharacter?: string;
    workshop?: string;
    initialVehicle?: string;
    finalVehicle?: string;
    initialPartsEngine?: string;
    finalPartsEngine?: string;
    initialPartsFrame?: string;
    finalPartsFrame?: string;
    initialPartsBody?: string;
    finalPartsBody?: string;
    initialPartsInterior?: string;
    finalPartsInterior?: string;
  };
  
  // Loading States
  isGeneratingHeader?: {
    mainCharacter?: boolean;
    workshop?: boolean;
    initialVehicle?: boolean;
    finalVehicle?: boolean;
    initialPartsEngine?: boolean;
    finalPartsEngine?: boolean;
    initialPartsFrame?: boolean;
    finalPartsFrame?: boolean;
    initialPartsBody?: boolean;
    finalPartsBody?: boolean;
    initialPartsInterior?: boolean;
    finalPartsInterior?: boolean;
  };
}

export interface ImageGenerationRequest {
  prompt: string;
  aspectRatio: AspectRatio;
}