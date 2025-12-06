
import React, { useState, useRef, useEffect } from 'react';
import SettingsPanel from './components/SettingsPanel';
import SceneView from './components/SceneView';
import HeaderImageCard from './components/HeaderImageCard';
import { AppSettings, AspectRatio, ScriptResponse, VehicleAnalysis, SceneData } from './types';
import { generateRestorationScript, generateSceneImage, editGeneratedImage, generateImageFromReference, analyzeVehicle, generateInitialVehicleFromUpload, setApiKeys } from './services/geminiService';
import { Sparkles, ScrollText, Loader2, X, Check, Languages, Wand2, Save, Upload, FilePlus, FolderOpen, FolderDown, Key, Trash2, Plus, FileText } from 'lucide-react';

type HeaderImageKey = 
  | 'mainCharacter' 
  | 'workshop' 
  | 'initialVehicle' 
  | 'finalVehicle'
  | 'initialPartsEngine' 
  | 'finalPartsEngine'
  | 'initialPartsFrame' 
  | 'finalPartsFrame'
  | 'initialPartsBody' 
  | 'finalPartsBody'
  | 'initialPartsInterior'
  | 'finalPartsInterior';

type EditTarget = 
  | { type: 'header'; key: HeaderImageKey }
  | { type: 'scene'; sceneNumber: number; frameType: 'start' | 'end' };

// Define Project Data Structure for Save/Load
interface ProjectData {
    version: number;
    timestamp: number;
    projectName: string;
    settings: AppSettings;
    idea: string;
    scriptData: ScriptResponse | null;
    analysisResult: VehicleAnalysis | null;
    uploadedVehicleImage: string | null;
}

const LOCAL_STORAGE_KEY = 'luxury_restore_autosave';
const API_KEY_STORAGE_KEY = 'luxury_restore_api_keys';

const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>({
    aspectRatio: AspectRatio.Landscape,
    sceneCount: 5,
    isCustomCount: false
  });
  
  const [projectName, setProjectName] = useState<string>('Untitled Project');
  const [idea, setIdea] = useState<string>('');
  const [scriptData, setScriptData] = useState<ScriptResponse | null>(null);
  const [isGeneratingScript, setIsGeneratingScript] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Analysis State
  const [uploadedVehicleImage, setUploadedVehicleImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<VehicleAnalysis | null>(null);

  // Global Language State
  const [displayLanguage, setDisplayLanguage] = useState<'vi' | 'en'>('vi');

  // Modal States
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [editPrompt, setEditPrompt] = useState<string>('');
  const [isProcessingEdit, setIsProcessingEdit] = useState<boolean>(false);

  // Auto Gen State
  const [isAutoGenerating, setIsAutoGenerating] = useState<boolean>(false);
  const [autoStats, setAutoStats] = useState<{ completed: number, total: number } | null>(null);
  
  // Batch Download State
  const [isDownloadingAll, setIsDownloadingAll] = useState<boolean>(false);

  // Key Manager State
  const [showKeyModal, setShowKeyModal] = useState<boolean>(false);
  const [apiKeys, setApiKeysState] = useState<string[]>([]);
  const [newKeyInput, setNewKeyInput] = useState<string>('');

  const projectFileInputRef = useRef<HTMLInputElement>(null);

  // --- INITIALIZATION ---

  useEffect(() => {
      // 1. Load API Keys
      const savedKeys = localStorage.getItem(API_KEY_STORAGE_KEY);
      if (savedKeys) {
          try {
              const keys = JSON.parse(savedKeys);
              if (Array.isArray(keys)) {
                  setApiKeysState(keys);
                  setApiKeys(keys); // Pass to Service
              }
          } catch (e) {
              console.error("Failed to parse API keys", e);
          }
      }

      // 2. Load Project Auto-save
      const savedData = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (savedData) {
          try {
              const json = JSON.parse(savedData) as ProjectData;
              setProjectName(json.projectName || 'Untitled Project');
              setSettings(json.settings);
              setIdea(json.idea);
              setAnalysisResult(json.analysisResult);
              setUploadedVehicleImage(json.uploadedVehicleImage);
              setScriptData(json.scriptData);
              console.log("Auto-loaded project from LocalStorage");
          } catch (e) {
              console.error("Failed to load auto-save data", e);
          }
      }
  }, []);

  // Save to LocalStorage when data changes (Debounced)
  useEffect(() => {
      const saveData = setTimeout(() => {
          const projectData: ProjectData = {
              version: 1,
              timestamp: Date.now(),
              projectName,
              settings,
              idea,
              scriptData,
              analysisResult,
              uploadedVehicleImage
          };

          try {
              localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(projectData));
          } catch (e) {
              console.warn("LocalStorage quota exceeded. Trying to save text-only version...");
              try {
                  const textOnlyData = {
                      ...projectData,
                      uploadedVehicleImage: null,
                      scriptData: scriptData ? {
                          ...scriptData,
                          headerImages: {},
                          scenes: scriptData.scenes.map(s => ({
                              ...s,
                              imageData: {}
                          }))
                      } : null
                  };
                  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(textOnlyData));
              } catch (innerE) {
                  console.error("Failed to save even text-only version", innerE);
              }
          }
      }, 2000);

      return () => clearTimeout(saveData);
  }, [projectName, settings, idea, scriptData, analysisResult, uploadedVehicleImage]);


  // --- KEY MANAGEMENT HANDLERS ---

  const handleAddKey = () => {
      if (!newKeyInput.trim()) return;
      const newKeys = [...apiKeys, newKeyInput.trim()];
      setApiKeysState(newKeys);
      setApiKeys(newKeys); // Update Service
      localStorage.setItem(API_KEY_STORAGE_KEY, JSON.stringify(newKeys));
      setNewKeyInput('');
  };

  const handleRemoveKey = (index: number) => {
      const newKeys = apiKeys.filter((_, i) => i !== index);
      setApiKeysState(newKeys);
      setApiKeys(newKeys); // Update Service
      localStorage.setItem(API_KEY_STORAGE_KEY, JSON.stringify(newKeys));
  };


  // --- LIVE SCRIPT EDITING HANDLER ---
  const handleUpdateSceneData = (sceneNumber: number, updates: Partial<SceneData>) => {
      setScriptData(prev => {
          if (!prev) return null;
          return {
              ...prev,
              scenes: prev.scenes.map(s => {
                  if (s.sceneNumber === sceneNumber) {
                      const newStartFrame = updates.startFrame ? { ...s.startFrame, ...updates.startFrame } : s.startFrame;
                      const newEndFrame = updates.endFrame ? { ...s.endFrame, ...updates.endFrame } : s.endFrame;

                      return {
                          ...s,
                          ...updates,
                          startFrame: newStartFrame,
                          endFrame: newEndFrame
                      };
                  }
                  return s;
              })
          };
      });
  };

  // --- Handlers for Analysis ---

  const handleAnalyzeVehicle = async (file: string | null) => {
      if (!idea && !file) return;
      setIsAnalyzing(true);
      try {
          const result = await analyzeVehicle(idea, file);
          setAnalysisResult(result);
      } catch (err: any) {
          console.error(err);
          if (err.message?.includes("No API Key")) {
              setShowKeyModal(true);
          }
          alert("Lỗi khi phân tích xe: " + err.message);
      } finally {
          setIsAnalyzing(false);
      }
  };

  const handleUpdateAnalysisResult = (text: string, lang: 'vi' | 'en') => {
      if (analysisResult) {
          if (lang === 'vi') {
             setAnalysisResult({ ...analysisResult, fullAnalysisTextVi: text });
          } else {
             setAnalysisResult({ ...analysisResult, fullAnalysisTextEn: text });
          }
      }
  };

  // --- Helper to update Header Image State ---
  const updateHeaderImageState = (key: HeaderImageKey, base64: string | undefined, isLoading: boolean) => {
    setScriptData(prev => {
        if (!prev) return null;
        return {
            ...prev,
            headerImages: {
                ...prev.headerImages,
                ...(base64 ? { [key]: base64 } : {})
            },
            isGeneratingHeader: {
                ...prev.isGeneratingHeader,
                [key]: isLoading
            }
        }
    });
  };

  // Safe Prompt Getter with Fallback
  const getSafePrompt = (prompt: string | undefined | null, fallbackContext: string): string => {
      if (prompt && prompt.trim().length > 5) return prompt;
      return `Hyper-realistic cinematic shot of ${fallbackContext}, studio lighting, 8k resolution, highly detailed automotive photography.`;
  };

  const generateAndSaveHeaderImage = async (
    key: HeaderImageKey, 
    prompt: string, 
    referenceImage?: string
  ): Promise<string> => {
      try {
          updateHeaderImageState(key, undefined, true);
          let base64 = "";
          
          // Safety Check: If prompt is empty, use a generic fallback based on key
          if (!prompt) {
              console.warn(`Missing prompt for ${key}, using key as fallback context.`);
              prompt = `Cinematic automotive shot of ${key.replace(/([A-Z])/g, ' $1').trim()}`;
          }

          if (referenceImage) {
              try {
                base64 = await generateImageFromReference(referenceImage, prompt, settings.aspectRatio);
              } catch (refError) {
                console.warn(`Reference generation failed for ${key}, falling back to text-to-image.`, refError);
                base64 = await generateSceneImage(prompt, settings.aspectRatio);
              }
          } else {
              base64 = await generateSceneImage(prompt, settings.aspectRatio);
          }
          
          updateHeaderImageState(key, base64, false);
          return base64;
      } catch (err) {
          console.error(`Error generating ${key}`, err);
          updateHeaderImageState(key, undefined, false);
          throw err;
      }
  };

  const handleGenerateScript = async () => {
    setIsGeneratingScript(true);
    setError(null);
    setScriptData(null);

    try {
      const effectiveIdea = idea.trim() 
        ? idea 
        : (analysisResult 
            ? `Restoration of a ${analysisResult.year} ${analysisResult.brand} ${analysisResult.model}` 
            : "");

      const data = await generateRestorationScript(
          effectiveIdea, 
          settings.sceneCount, 
          settings.aspectRatio,
          analysisResult || undefined
      );
      
      const initialData: ScriptResponse = {
        ...data,
        vehicleAnalysis: analysisResult || undefined,
        isGeneratingHeader: {
          mainCharacter: true,
          workshop: true, 
          initialVehicle: true,
          finalVehicle: false, // Wait for dependency
          initialPartsEngine: false,
          finalPartsEngine: false,
          initialPartsFrame: false,
          finalPartsFrame: false,
          initialPartsBody: false,
          finalPartsBody: false,
          initialPartsInterior: false,
          finalPartsInterior: false
        }
      };
      
      setScriptData(initialData);
      setIsGeneratingScript(false); 

      // --- LOGIC UPGRADE: HIERARCHICAL DEPENDENCY (Final Vehicle is the Master Anchor) ---
      
      const vehicleInfo = analysisResult ? `${analysisResult.brand} ${analysisResult.model}` : "Vehicle";

      // 1. Independent: Character & Workshop
      generateAndSaveHeaderImage('mainCharacter', getSafePrompt(data.mainCharacterPrompt, "Mechanic Portrait")).catch(e => console.error("Char fail", e));
      generateAndSaveHeaderImage('workshop', getSafePrompt(data.workshopPrompt, "Car Workshop")).catch(e => console.error("Workshop fail", e)); 

      // 2. The Anchor: Initial Vehicle
      let initialVehicleImg = "";
      try {
          updateHeaderImageState('initialVehicle', undefined, true);
          if (uploadedVehicleImage) {
              initialVehicleImg = await generateInitialVehicleFromUpload(uploadedVehicleImage, settings.aspectRatio);
          } else {
              initialVehicleImg = await generateSceneImage(getSafePrompt(data.initialVehiclePrompt, "Old Rusty Car"), settings.aspectRatio);
          }
          updateHeaderImageState('initialVehicle', initialVehicleImg, false);
      } catch (e) {
          console.error("Initial Vehicle Failed", e);
          updateHeaderImageState('initialVehicle', undefined, false);
      }

      // 3. The Master Goal: Final Vehicle
      // CRITICAL CHANGE: We must generate this BEFORE parts to ensure consistency
      let finalVehicleImg = "";
      try {
           // Try to use Initial Vehicle as structure reference for Final Vehicle
           finalVehicleImg = await generateAndSaveHeaderImage('finalVehicle', getSafePrompt(data.finalVehiclePrompt, `Restored ${vehicleInfo}`), initialVehicleImg);
      } catch (e) {
           console.error("Final Vehicle Failed", e);
      }

      // 4. Hierarchical Assembly Lines (Dependent on Initial AND Final Vehicle)
      // Now we have both endpoints (Start state and End state). 
      
      // Helper function for a Part Line
      const runPartLine = async (
          initKey: HeaderImageKey, 
          finalKey: HeaderImageKey, 
          initPrompt: string, 
          finalPrompt: string, 
          initAnchor: string,
          finalAnchor: string
      ) => {
          let oldPartImg = "";
          
          // Step A: Generate Old Part (Ref: Initial Vehicle)
          try {
              oldPartImg = await generateAndSaveHeaderImage(initKey, getSafePrompt(initPrompt, `Old Rusty ${initKey} of ${vehicleInfo}`), initAnchor);
          } catch (e) {
              console.warn(`${initKey} failed, skipping to Final part.`);
          }

          // Step B: Generate New Part (Ref: Final Vehicle - The Master Anchor)
          // This forces "New Body" to look like "Finished Vehicle"
          try {
              await generateAndSaveHeaderImage(finalKey, getSafePrompt(finalPrompt, `Brand new Restored ${finalKey} of ${vehicleInfo}`), finalAnchor || oldPartImg || initAnchor);
          } catch (e) {
              console.error(`${finalKey} failed completely.`, e);
          }
      };

      // Launch Parallel Lines (Now safely dependent on pre-calculated Anchors)
      
      // Line A: Engine
      runPartLine('initialPartsEngine', 'finalPartsEngine', data.initialPartsEnginePrompt, data.finalPartsEnginePrompt, initialVehicleImg, finalVehicleImg);

      // Line B: Frame
      runPartLine('initialPartsFrame', 'finalPartsFrame', data.initialPartsFramePrompt, data.finalPartsFramePrompt, initialVehicleImg, finalVehicleImg);

      // Line C: Body
      runPartLine('initialPartsBody', 'finalPartsBody', data.initialPartsBodyPrompt, data.finalPartsBodyPrompt, initialVehicleImg, finalVehicleImg);

      // Line D: Interior
      runPartLine('initialPartsInterior', 'finalPartsInterior', data.initialPartsInteriorPrompt, data.finalPartsInteriorPrompt, initialVehicleImg, finalVehicleImg);

    } catch (err: any) {
      console.error(err);
      if (err.message?.includes("No API Key")) {
          setShowKeyModal(true);
      }
      setError("Không thể tạo kịch bản. Vui lòng kiểm tra API Key hoặc thử lại sau.");
      setIsGeneratingScript(false);
    }
  };

  const handleRetryHeaderImage = (key: HeaderImageKey, prompt: string) => {
    // Retry logic should also respect the hierarchy
    let referenceKey: HeaderImageKey | undefined;

    if (key.startsWith('finalParts')) {
        referenceKey = 'finalVehicle'; // Final Parts depend on Final Vehicle
    } else if (key === 'finalVehicle') {
        referenceKey = 'initialVehicle';
    } else if (key.startsWith('initialParts')) {
        referenceKey = 'initialVehicle';
    }

    const referenceImage = referenceKey ? scriptData?.headerImages?.[referenceKey] : undefined;
    
    if (key === 'initialVehicle' && uploadedVehicleImage) {
         updateHeaderImageState(key, undefined, true);
         generateInitialVehicleFromUpload(uploadedVehicleImage, settings.aspectRatio)
            .then(img => updateHeaderImageState(key, img, false))
            .catch(() => generateAndSaveHeaderImage(key, prompt)); 
         return;
    }

    // Use Safe Prompt on Retry too
    generateAndSaveHeaderImage(key, getSafePrompt(prompt, key), referenceImage);
  }

  // --- AUTO GENERATION LOGIC ---

  const getSourceImageForAuto = (sourceTag: string, headerImages: any, prevSceneEndImage?: string): string | undefined => {
       if (sourceTag === 'PREV_SCENE') {
           return prevSceneEndImage;
       } else if (sourceTag && sourceTag.startsWith('REF_')) {
           const keyMap: Record<string, HeaderImageKey> = {
               'REF_WORKSHOP': 'workshop',
               'REF_INITIAL_VEHICLE': 'initialVehicle',
               'REF_FINAL_VEHICLE': 'finalVehicle',
               'REF_INITIAL_ENGINE': 'initialPartsEngine',
               'REF_FINAL_ENGINE': 'finalPartsEngine',
               'REF_INITIAL_FRAME': 'initialPartsFrame',
               'REF_FINAL_FRAME': 'finalPartsFrame',
               'REF_INITIAL_BODY': 'initialPartsBody',
               'REF_FINAL_BODY': 'finalPartsBody',
               'REF_INITIAL_INTERIOR': 'initialPartsInterior',
               'REF_FINAL_INTERIOR': 'finalPartsInterior',
           };
           const headerKey = keyMap[sourceTag];
           return headerKey ? headerImages?.[headerKey] : undefined;
       }
       return undefined;
  };

  // Helper to update scene image in state
  const updateSceneImageState = (sceneNumber: number, type: 'start' | 'end', isLoading: boolean, imageData?: string) => {
      setScriptData(prev => {
          if (!prev) return null;
          return {
              ...prev,
              scenes: prev.scenes.map(s => {
                  if (s.sceneNumber === sceneNumber) {
                      return {
                          ...s,
                          isGeneratingImage: { ...s.isGeneratingImage, [type]: isLoading },
                          imageData: imageData ? { ...s.imageData, [type]: imageData } : s.imageData
                      };
                  }
                  return s;
              })
          };
      });
  };

  const handleAutoGenerateAll = async () => {
    if (!scriptData || !scriptData.headerImages) return;
    setIsAutoGenerating(true);
    
    // Init Progress
    const totalImages = scriptData.scenes.length * 2;
    setAutoStats({ completed: 0, total: totalImages });

    // Group scenes into independent "Chains" (Segments)
    // A chain breaks when a scene is NOT dependent on PREV_SCENE
    const segments: SceneData[][] = [];
    let currentSegment: SceneData[] = [];

    scriptData.scenes.forEach(scene => {
        const isContinuity = scene.startFrame.imageInputSource === 'PREV_SCENE';
        if (!isContinuity && currentSegment.length > 0) {
            segments.push(currentSegment);
            currentSegment = [];
        }
        currentSegment.push(scene);
    });
    if (currentSegment.length > 0) segments.push(currentSegment);

    // Process a single chain sequentially
    const processChain = async (chain: SceneData[]) => {
        let prevEndImage = "";
        
        for (const scene of chain) {
            // 1. Start Frame
            updateSceneImageState(scene.sceneNumber, 'start', true);
            
            let startImg = "";
            let sourceImg = getSourceImageForAuto(scene.startFrame.imageInputSource, scriptData.headerImages, prevEndImage);
            
            // Special case: If prevEndImage is empty (e.g. start of chain continuity fail), try to get from state
            if (!sourceImg && scene.startFrame.imageInputSource === 'PREV_SCENE' && scene.sceneNumber > 1 && !prevEndImage) {
                 const prevS = scriptData.scenes.find(s => s.sceneNumber === scene.sceneNumber - 1);
                 sourceImg = prevS?.imageData?.end;
            }

            try {
                if (sourceImg) {
                    startImg = await generateImageFromReference(sourceImg, scene.startFrame.imagePrompt, settings.aspectRatio);
                } else {
                    startImg = await generateSceneImage(scene.startFrame.imagePrompt, settings.aspectRatio);
                }
                updateSceneImageState(scene.sceneNumber, 'start', false, startImg);
            } catch (e) {
                console.error(`Err Scene ${scene.sceneNumber} Start`, e);
                updateSceneImageState(scene.sceneNumber, 'start', false);
            } finally {
                setAutoStats(prev => prev ? ({ ...prev, completed: prev.completed + 1 }) : null);
            }

            // 2. End Frame
            if (startImg) {
                updateSceneImageState(scene.sceneNumber, 'end', true);
                try {
                    const endImg = await generateImageFromReference(startImg, scene.endFrame.imagePrompt, settings.aspectRatio);
                    updateSceneImageState(scene.sceneNumber, 'end', false, endImg);
                    prevEndImage = endImg; // Set for next iteration
                } catch (e) {
                     console.error(`Err Scene ${scene.sceneNumber} End`, e);
                     updateSceneImageState(scene.sceneNumber, 'end', false);
                } finally {
                     setAutoStats(prev => prev ? ({ ...prev, completed: prev.completed + 1 }) : null);
                }
            } else {
                 prevEndImage = ""; // Break continuity if start failed
                 // Still count as 'processed' even if skipped due to error
                 setAutoStats(prev => prev ? ({ ...prev, completed: prev.completed + 1 }) : null);
            }
        }
    };

    // Run chains with limited concurrency (Smart Waterfall)
    const MAX_CONCURRENCY = 3;
    const pendingChains = [...segments];
    const activePromises: Promise<void>[] = [];

    while (pendingChains.length > 0 || activePromises.length > 0) {
        while (pendingChains.length > 0 && activePromises.length < MAX_CONCURRENCY) {
            const chain = pendingChains.shift()!;
            const p = processChain(chain).then(() => {
                activePromises.splice(activePromises.indexOf(p), 1);
            });
            activePromises.push(p);
        }
        if (activePromises.length > 0) {
            await Promise.race(activePromises);
        }
    }

    setIsAutoGenerating(false);
    setAutoStats(null);
  };


  const handleGenerateImage = async (sceneNumber: number, type: 'start' | 'end', prompt: string) => {
    if (!scriptData) return;

    setScriptData(prev => {
        if (!prev) return null;
        return {
            ...prev,
            scenes: prev.scenes.map(s => {
                if (s.sceneNumber === sceneNumber) {
                    return {
                        ...s,
                        isGeneratingImage: {
                            ...s.isGeneratingImage,
                            [type]: true
                        }
                    };
                }
                return s;
            })
        };
    });

    try {
        let base64Image = "";
        let sourceImage = "";
        
        if (type === 'start') {
            const scene = scriptData.scenes.find(s => s.sceneNumber === sceneNumber);
            const sourceTag = scene?.startFrame.imageInputSource;
            // Manual generation source lookup logic
            if (sourceTag === 'PREV_SCENE') {
                const prevScene = scriptData.scenes.find(s => s.sceneNumber === sceneNumber - 1);
                if (prevScene?.imageData?.end) {
                    sourceImage = prevScene.imageData.end;
                }
            } else if (sourceTag) {
                 sourceImage = getSourceImageForAuto(sourceTag, scriptData.headerImages, undefined);
            }
        } else {
             const scene = scriptData.scenes.find(s => s.sceneNumber === sceneNumber);
             if (scene?.imageData?.start) {
                 sourceImage = scene.imageData.start;
             }
        }

        if (sourceImage) {
            base64Image = await generateImageFromReference(sourceImage, prompt, settings.aspectRatio);
        } else {
            base64Image = await generateSceneImage(prompt, settings.aspectRatio);
        }

        updateSceneImageState(sceneNumber, type, false, base64Image);

    } catch (err) {
        console.error(err);
        updateSceneImageState(sceneNumber, type, false);
        const message = (err as Error).message;
        if (message.includes("No API Key")) {
            setShowKeyModal(true);
        }
        alert(`Không thể tạo ảnh cho cảnh ${sceneNumber}. Lỗi: ${message}`);
    }
  };

  // --- BATCH DOWNLOAD HANDLER ---
  const handleDownloadAllImages = async () => {
      if (!scriptData) return;
      setIsDownloadingAll(true);

      const downloadImage = (url: string, filename: string) => {
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
      };

      const tasks: {url: string, filename: string}[] = [];

      scriptData.scenes.forEach(scene => {
          if (scene.imageData?.start) {
              tasks.push({ url: scene.imageData.start, filename: `${scene.sceneNumber}a.png` });
          }
          if (scene.imageData?.end) {
              tasks.push({ url: scene.imageData.end, filename: `${scene.sceneNumber}b.png` });
          }
      });

      if (tasks.length === 0) {
          alert("Không có hình ảnh nào để tải xuống.");
          setIsDownloadingAll(false);
          return;
      }

      if (confirm(`Bạn sắp tải xuống ${tasks.length} hình ảnh. Trình duyệt có thể yêu cầu xác nhận tải nhiều file. Tiếp tục?`)) {
          for (let i = 0; i < tasks.length; i++) {
              const task = tasks[i];
              downloadImage(task.url, task.filename);
              // Sequential Delay 300ms
              await new Promise(resolve => setTimeout(resolve, 300));
          }
      }
      
      setIsDownloadingAll(false);
  };

  // --- EXPORT VEO PROMPTS HANDLER ---
  const handleExportVeoPrompts = () => {
    if (!scriptData) return;

    let fileContent = "";
    
    // We enforce English Prompts here as requested
    scriptData.scenes.forEach(scene => {
        const title = `Scene ${scene.sceneNumber}`;
        const content = scene.veoPromptEn || scene.veoPrompt || "(No Veo prompt available)";
        
        fileContent += `${title}\n${content}\n====\n`;
    });

    const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${projectName.replace(/\s+/g, '_')}_Veo_Prompts_EN.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // --- PROJECT MANAGEMENT HANDLERS ---

  const handleSaveProject = () => {
      const projectData: ProjectData = {
          version: 1,
          timestamp: Date.now(),
          projectName,
          settings,
          idea,
          scriptData,
          analysisResult,
          uploadedVehicleImage
      };

      const blob = new Blob([JSON.stringify(projectData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${projectName.replace(/\s+/g, '_')}_restore_project.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
  };

  const handleLoadProjectClick = () => {
      projectFileInputRef.current?.click();
  };

  const handleLoadProjectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
          try {
              const json = JSON.parse(event.target?.result as string) as ProjectData;
              if (json.version !== 1) {
                  alert("Phiên bản file dự án không tương thích.");
                  return;
              }
              
              // Restore State
              setProjectName(json.projectName || 'Untitled');
              setSettings(json.settings);
              setIdea(json.idea);
              setAnalysisResult(json.analysisResult);
              setUploadedVehicleImage(json.uploadedVehicleImage);
              setScriptData(json.scriptData);
              
              alert("Đã tải dự án thành công!");
          } catch (err) {
              console.error("Load error", err);
              alert("Lỗi khi đọc file dự án. File có thể bị hỏng.");
          } finally {
              // Reset input value inside onload to allow re-uploading the same file after processing is done
              if (projectFileInputRef.current) {
                  projectFileInputRef.current.value = '';
              }
          }
      };
      reader.readAsText(file);
  };

  const handleNewProject = () => {
      if (window.confirm("Tạo dự án mới sẽ xóa toàn bộ dữ liệu hiện tại chưa lưu. Bạn có chắc chắn không?")) {
          setProjectName('Untitled Project');
          setIdea('');
          setScriptData(null);
          setAnalysisResult(null);
          setUploadedVehicleImage(null);
          localStorage.removeItem(LOCAL_STORAGE_KEY);
          setError(null);
      }
  };

  // ... (Existing handlers: handleDeleteImage, handleDownloadUrl, handleUploadHeaderImage, modal handlers, submitEditImage)

  const handleDeleteImage = (key: HeaderImageKey) => {
    if (window.confirm("Bạn có chắc chắn muốn xóa hình ảnh này không?")) {
        setScriptData(prev => {
            if (!prev) return null;
            return {
                ...prev,
                headerImages: {
                    ...prev.headerImages,
                    [key]: undefined
                }
            }
        });
    }
  };

  const handleDownloadUrl = (url: string, filename: string) => {
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  const handleUploadHeaderImage = (key: HeaderImageKey, file: File) => {
      const reader = new FileReader();
      reader.onloadend = () => {
          const base64String = reader.result as string;
          setScriptData(prev => {
            if (!prev) return null;
            return {
                ...prev,
                headerImages: {
                    ...prev.headerImages,
                    [key]: base64String
                }
            }
        });
      };
      reader.readAsDataURL(file);
  };

  const openHeaderEditModal = (key: HeaderImageKey) => {
      setEditTarget({ type: 'header', key });
      setEditPrompt('');
  };

  const openSceneEditModal = (sceneNumber: number, frameType: 'start' | 'end') => {
      setEditTarget({ type: 'scene', sceneNumber, frameType });
      setEditPrompt('');
  }

  const submitEditImage = async () => {
      if (!editTarget || !scriptData || !editPrompt.trim()) return;

      setIsProcessingEdit(true);
      try {
          if (editTarget.type === 'header') {
              const originalImage = scriptData.headerImages?.[editTarget.key];
              if (!originalImage) return;
              const newImage = await editGeneratedImage(originalImage, editPrompt, settings.aspectRatio);
              setScriptData(prev => {
                  if(!prev) return null;
                  return {
                      ...prev,
                      headerImages: {
                          ...prev.headerImages,
                          [editTarget.key]: newImage
                      }
                  }
              });
          } else {
              // Edit Scene Image
              const sceneIndex = scriptData.scenes.findIndex(s => s.sceneNumber === editTarget.sceneNumber);
              if (sceneIndex === -1) return;
              const scene = scriptData.scenes[sceneIndex];
              const originalImage = scene.imageData?.[editTarget.frameType];
              if (!originalImage) return;

              const newImage = await editGeneratedImage(originalImage, editPrompt, settings.aspectRatio);

              setScriptData(prev => {
                if (!prev) return null;
                const newScenes = prev.scenes.map(s => {
                    if (s.sceneNumber === editTarget.sceneNumber) {
                         return {
                             ...s,
                             imageData: {
                                 ...s.imageData,
                                 [editTarget.frameType]: newImage
                             }
                         };
                    }
                    return s;
                });
                return { ...prev, scenes: newScenes };
              });
          }

          setEditTarget(null);
          setEditPrompt('');
      } catch (err: any) {
          alert("Lỗi khi chỉnh sửa ảnh: " + err.message);
      } finally {
          setIsProcessingEdit(false);
      }
  };

  const getAspectRatioClass = () => {
    switch (settings.aspectRatio) {
      case AspectRatio.Square: return 'aspect-square';
      case AspectRatio.Portrait: return 'aspect-[9/16]';
      case AspectRatio.Landscape: return 'aspect-video';
      default: return 'aspect-video';
    }
  };

  const renderScenes = () => {
      if (!scriptData) return null;

      let currentPhase = "";
      
      return scriptData.scenes.map((scene, index) => {
          const phaseName = displayLanguage === 'vi' ? scene.phaseVi : scene.phaseEn;
          const showHeader = phaseName !== currentPhase;
          if (showHeader) currentPhase = phaseName;

          return (
              <React.Fragment key={scene.sceneNumber}>
                  {showHeader && (
                      <div className="my-8 pt-4 pb-2 border-b-2 border-gold-600 text-center relative">
                           <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-luxury-black px-4 text-gold-400">
                                <Sparkles size={20} className="inline-block" />
                           </div>
                           <h2 className="text-xl font-serif text-gold-500 font-bold uppercase tracking-[0.2em] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                               {phaseName}
                           </h2>
                      </div>
                  )}
                  <SceneView 
                        scene={scene}
                        aspectRatio={settings.aspectRatio}
                        onGenerateImage={handleGenerateImage}
                        onPreview={setPreviewImage}
                        onDownload={handleDownloadUrl}
                        onEdit={openSceneEditModal}
                        isFirstScene={index === 0}
                        language={displayLanguage}
                        onUpdate={(updates) => handleUpdateSceneData(scene.sceneNumber, updates)}
                    />
              </React.Fragment>
          );
      });
  };

  const disableActions = isGeneratingScript || isAutoGenerating || isDownloadingAll;

  return (
    <div className="flex h-screen w-screen overflow-hidden font-sans">
      {/* LEFT PANEL */}
      <div className="w-1/3 min-w-[350px] max-w-[450px] h-full shadow-[5px_0_30px_rgba(0,0,0,0.8)] z-20">
        <SettingsPanel 
          settings={settings}
          onSettingsChange={setSettings}
          idea={idea}
          onIdeaChange={setIdea}
          onGenerate={handleGenerateScript}
          isGenerating={isGeneratingScript}
          onAnalyze={handleAnalyzeVehicle}
          isAnalyzing={isAnalyzing}
          analysisResult={analysisResult}
          onUpdateAnalysis={handleUpdateAnalysisResult}
          uploadedImage={uploadedVehicleImage}
          onUploadImage={setUploadedVehicleImage}
          onPreviewImage={setPreviewImage}
        />
      </div>

      {/* RIGHT PANEL - CONTENT */}
      <div className="flex-1 h-full bg-[url('https://www.transparenttextures.com/patterns/black-linen.png')] bg-luxury-black overflow-y-auto relative flex flex-col">
        
        {/* --- TOP BAR (PROJECT & KEY MANAGEMENT) --- */}
        <div className="bg-luxury-black/90 border-b border-gold-800/50 p-4 sticky top-0 z-30 backdrop-blur-md flex justify-between items-center shadow-lg">
            <div className="flex items-center gap-4 flex-1">
                <input 
                    type="text" 
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="Tên dự án..."
                    className="bg-transparent border-b border-gold-700/50 text-gold-400 font-serif text-lg focus:border-gold-500 outline-none w-full max-w-xs placeholder-gold-800 hidden md:block"
                />
            </div>
            
            <div className="flex items-center gap-2">
                
                {/* AUTO GENERATE BUTTONS (Moved Here) */}
                {scriptData && (
                    <div className="flex items-center gap-2 mr-4 border-r border-gold-800 pr-4">
                        <div className="flex flex-col items-end gap-1">
                            <button 
                                onClick={handleAutoGenerateAll}
                                disabled={isAutoGenerating}
                                className="bg-gold-600 hover:bg-gold-500 text-black px-3 py-1.5 rounded font-bold text-[10px] uppercase tracking-wide flex items-center gap-2 shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed min-w-[100px] justify-center"
                            >
                                {isAutoGenerating ? <Loader2 className="animate-spin" size={12} /> : <Wand2 size={12} />}
                                {isAutoGenerating ? 'AUTO RUNNING...' : 'AUTO RUN'}
                            </button>
                            {isAutoGenerating && autoStats && (
                                <div className="w-full h-1 bg-gray-800 rounded-full overflow-hidden">
                                    <div 
                                        className="h-full bg-gold-500 transition-all duration-300 shadow-[0_0_10px_#D4AF37]" 
                                        style={{width: `${(autoStats.completed / autoStats.total) * 100}%`}}
                                    ></div>
                                </div>
                            )}
                        </div>

                        <button 
                            onClick={handleDownloadAllImages}
                            disabled={disableActions}
                            className="bg-gray-800 border border-gold-700/30 hover:bg-gray-700 text-gold-400 px-3 py-1.5 rounded font-bold text-[10px] uppercase tracking-wide flex items-center gap-2 shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            title={displayLanguage === 'vi' ? 'Tải tất cả ảnh' : 'Download All Images'}
                        >
                            {isDownloadingAll ? <Loader2 className="animate-spin" size={12} /> : <FolderDown size={12} />}
                            <span className="hidden xl:inline">DOWNLOAD</span>
                        </button>

                         {/* NEW EXPORT VEO BUTTON */}
                         <button 
                            onClick={handleExportVeoPrompts}
                            disabled={disableActions}
                            className="bg-gray-800 border border-gold-700/30 hover:bg-gray-700 text-gold-400 px-3 py-1.5 rounded font-bold text-[10px] uppercase tracking-wide flex items-center gap-2 shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Export Veo Prompts (.txt)"
                        >
                            <FileText size={12} />
                            <span className="hidden xl:inline">EXPORT VEO</span>
                        </button>

                         <div className="flex bg-gold-900/40 rounded-full border border-gold-700 p-0.5 ml-1">
                            <button onClick={() => setDisplayLanguage('vi')} className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-all ${displayLanguage === 'vi' ? 'bg-gold-500 text-black' : 'text-gold-500 hover:text-gold-300'}`}>VI</button>
                            <button onClick={() => setDisplayLanguage('en')} className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-all ${displayLanguage === 'en' ? 'bg-gold-500 text-black' : 'text-gold-500 hover:text-gold-300'}`}>EN</button>
                        </div>
                    </div>
                )}

                {/* KEY MANAGER BUTTON */}
                <button 
                    onClick={() => setShowKeyModal(true)}
                    className="flex items-center gap-2 px-3 py-1.5 bg-gray-800/50 text-gold-500 border border-gold-900 rounded text-xs hover:bg-gold-900/50 transition-all mr-2"
                    title="Quản lý API Key"
                >
                    <Key size={14} /> <span className="hidden xl:inline">KEYS</span>
                </button>

                <button 
                    onClick={handleNewProject}
                    disabled={disableActions}
                    className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 text-gray-300 rounded text-xs hover:bg-gray-700 transition-all disabled:opacity-50"
                    title="Tạo mới"
                >
                    <FilePlus size={14} />
                </button>
                <button 
                    onClick={handleLoadProjectClick}
                    disabled={disableActions}
                    className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 text-gray-300 rounded text-xs hover:bg-gray-700 transition-all disabled:opacity-50"
                    title="Tải lên"
                >
                    <FolderOpen size={14} />
                </button>
                <input 
                    type="file" 
                    ref={projectFileInputRef} 
                    onChange={handleLoadProjectFile} 
                    accept=".json" 
                    className="hidden" 
                />
                <button 
                    onClick={handleSaveProject}
                    disabled={disableActions || !scriptData}
                    className="flex items-center gap-2 px-3 py-1.5 bg-gold-600 text-black font-bold rounded text-xs hover:bg-gold-500 transition-all disabled:opacity-50"
                    title="Lưu dự án"
                >
                    <Save size={14} /> <span className="hidden xl:inline">LƯU</span>
                </button>
            </div>
        </div>

        <div className="p-8 relative flex-1">
            {/* ... (Existing Content Structure) ... */}
            <div className="absolute inset-6 border border-gold-700/20 pointer-events-none rounded-xl"></div>
            <div className="absolute inset-7 border border-gold-700/10 pointer-events-none rounded-lg"></div>

            <div className="max-w-7xl mx-auto relative z-10 pl-4 pr-4 pb-20">
            
            <div className="flex items-center justify-between mb-8 border-b border-gold-800 pb-4">
                <div className="flex items-center gap-4">
                    <ScrollText className="text-gold-500" />
                    <h2 className="text-2xl font-serif text-gold-400 tracking-widest uppercase">
                        {displayLanguage === 'vi' ? 'Kịch Bản Chi Tiết' : 'Detailed Script'}
                    </h2>
                </div>
            </div>

            {error && <div className="bg-red-900/20 border border-red-500 text-red-400 p-4 rounded mb-6 text-center">{error}</div>}

            {!scriptData && !isGeneratingScript && (
                <div className="h-[60vh] flex flex-col items-center justify-center text-gray-600 gap-4">
                <Sparkles size={48} className="opacity-20" />
                <p className="text-lg font-serif">Hãy nhập ý tưởng và nhấn "TẠO KỊCH BẢN" để bắt đầu</p>
                </div>
            )}

            {isGeneratingScript && (
                <div className="h-[60vh] flex flex-col items-center justify-center text-gold-500 gap-6">
                    <div className="relative w-16 h-16">
                        <div className="absolute inset-0 border-t-2 border-gold-500 rounded-full animate-spin"></div>
                        <div className="absolute inset-2 border-r-2 border-gold-700 rounded-full animate-spin animation-delay-200"></div>
                    </div>
                    <p className="font-serif animate-pulse tracking-widest">ĐANG PHÂN TÍCH QUY TRÌNH & VIẾT KỊCH BẢN (CHẾ ĐỘ BATCH)...</p>
                </div>
            )}

            {scriptData && (
                <div className="space-y-8 animate-fade-in-up">
                    
                    {/* --- REFERENCE HEADER --- */}
                    <div className="bg-black/80 p-6 rounded-lg border border-gold-800/50 mb-10 shadow-lg relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-gold-600 to-transparent"></div>
                        <h1 className="text-3xl font-serif text-gold-400 mb-8 text-center uppercase tracking-wide drop-shadow-md">
                            {displayLanguage === 'vi' ? scriptData.titleVi : scriptData.titleEn}
                        </h1>
                        
                        {/* Row 1: Character & Workshop */}
                        <div className="flex flex-col lg:flex-row justify-center gap-8 mb-10">
                        <div className="flex-1 max-w-sm">
                            <HeaderImageCard 
                                title={displayLanguage === 'vi' ? "Người thợ (Nhân vật)" : "Hero Mechanic"}
                                description={scriptData.mainCharacterPrompt}
                                imageSrc={scriptData.headerImages?.mainCharacter}
                                isLoading={!!scriptData.isGeneratingHeader?.mainCharacter}
                                aspectRatioClass={getAspectRatioClass()}
                                onRetry={() => handleRetryHeaderImage('mainCharacter', scriptData.mainCharacterPrompt)}
                                onDelete={() => handleDeleteImage('mainCharacter')}
                                onDownload={() => scriptData.headerImages?.mainCharacter && handleDownloadUrl(scriptData.headerImages.mainCharacter, 'main_character.png')}
                                onPreview={() => setPreviewImage(scriptData.headerImages?.mainCharacter || null)}
                                onEdit={() => openHeaderEditModal('mainCharacter')}
                                onUpload={(file) => handleUploadHeaderImage('mainCharacter', file)}
                            />
                        </div>
                        <div className="flex-1 max-w-sm">
                            <HeaderImageCard 
                                title={displayLanguage === 'vi' ? "Xưởng / Gara (Bối cảnh)" : "Workshop / Garage (Stage)"}
                                description={scriptData.workshopPrompt}
                                imageSrc={scriptData.headerImages?.workshop}
                                isLoading={!!scriptData.isGeneratingHeader?.workshop}
                                aspectRatioClass={getAspectRatioClass()}
                                onRetry={() => handleRetryHeaderImage('workshop', scriptData.workshopPrompt)}
                                onDelete={() => handleDeleteImage('workshop')}
                                onDownload={() => scriptData.headerImages?.workshop && handleDownloadUrl(scriptData.headerImages.workshop, 'workshop.png')}
                                onPreview={() => setPreviewImage(scriptData.headerImages?.workshop || null)}
                                onEdit={() => openHeaderEditModal('workshop')}
                                onUpload={(file) => handleUploadHeaderImage('workshop', file)}
                            />
                        </div>
                        </div>
                        <div className="border-t border-gold-900/50 my-6"></div>

                        {/* 5 Rows Comparison Grid */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16">
                            
                            {/* COLUMN 1: BEFORE */}
                            <div className="space-y-8 bg-luxury-panel/30 p-6 rounded-lg border border-gold-900/30">
                                <h3 className="text-center text-gray-400 font-serif italic text-lg border-b border-gray-800 pb-4 mb-4">{displayLanguage === 'vi' ? 'TRẠNG THÁI BAN ĐẦU (Cũ)' : 'INITIAL STATE (The Old)'}</h3>
                                
                                <HeaderImageCard title={displayLanguage === 'vi' ? "1. Xe (Nguyên trạng)" : "1. Vehicle (Initial)"} description={scriptData.initialVehiclePrompt} imageSrc={scriptData.headerImages?.initialVehicle} isLoading={!!scriptData.isGeneratingHeader?.initialVehicle} aspectRatioClass={getAspectRatioClass()} onRetry={() => handleRetryHeaderImage('initialVehicle', scriptData.initialVehiclePrompt)} onDelete={() => handleDeleteImage('initialVehicle')} onDownload={() => scriptData.headerImages?.initialVehicle && handleDownloadUrl(scriptData.headerImages.initialVehicle, 'initial_vehicle.png')} onPreview={() => setPreviewImage(scriptData.headerImages?.initialVehicle || null)} onEdit={() => openHeaderEditModal('initialVehicle')} onUpload={(file) => handleUploadHeaderImage('initialVehicle', file)} />
                                
                                <HeaderImageCard title={displayLanguage === 'vi' ? "2. Động cơ (Cũ)" : "2. The Heart (Old)"} description={scriptData.initialPartsEnginePrompt} imageSrc={scriptData.headerImages?.initialPartsEngine} isLoading={!!scriptData.isGeneratingHeader?.initialPartsEngine} aspectRatioClass={getAspectRatioClass()} onRetry={() => handleRetryHeaderImage('initialPartsEngine', scriptData.initialPartsEnginePrompt)} onDelete={() => handleDeleteImage('initialPartsEngine')} onDownload={() => scriptData.headerImages?.initialPartsEngine && handleDownloadUrl(scriptData.headerImages.initialPartsEngine, 'initial_engine.png')} onPreview={() => setPreviewImage(scriptData.headerImages?.initialPartsEngine || null)} onEdit={() => openHeaderEditModal('initialPartsEngine')} onUpload={(file) => handleUploadHeaderImage('initialPartsEngine', file)} />

                                <HeaderImageCard title={displayLanguage === 'vi' ? "3. Khung sườn (Cũ)" : "3. The Bones (Old)"} description={scriptData.initialPartsFramePrompt} imageSrc={scriptData.headerImages?.initialPartsFrame} isLoading={!!scriptData.isGeneratingHeader?.initialPartsFrame} aspectRatioClass={getAspectRatioClass()} onRetry={() => handleRetryHeaderImage('initialPartsFrame', scriptData.initialPartsFramePrompt)} onDelete={() => handleDeleteImage('initialPartsFrame')} onDownload={() => scriptData.headerImages?.initialPartsFrame && handleDownloadUrl(scriptData.headerImages.initialPartsFrame, 'initial_frame.png')} onPreview={() => setPreviewImage(scriptData.headerImages?.initialPartsFrame || null)} onEdit={() => openHeaderEditModal('initialPartsFrame')} onUpload={(file) => handleUploadHeaderImage('initialPartsFrame', file)} />

                                <HeaderImageCard title={displayLanguage === 'vi' ? "4. Thân vỏ (Cũ)" : "4. The Face (Old)"} description={scriptData.initialPartsBodyPrompt} imageSrc={scriptData.headerImages?.initialPartsBody} isLoading={!!scriptData.isGeneratingHeader?.initialPartsBody} aspectRatioClass={getAspectRatioClass()} onRetry={() => handleRetryHeaderImage('initialPartsBody', scriptData.initialPartsBodyPrompt)} onDelete={() => handleDeleteImage('initialPartsBody')} onDownload={() => scriptData.headerImages?.initialPartsBody && handleDownloadUrl(scriptData.headerImages.initialPartsBody, 'initial_body.png')} onPreview={() => setPreviewImage(scriptData.headerImages?.initialPartsBody || null)} onEdit={() => openHeaderEditModal('initialPartsBody')} onUpload={(file) => handleUploadHeaderImage('initialPartsBody', file)} />
                                
                                {/* Interior Row */}
                                <HeaderImageCard title={displayLanguage === 'vi' ? "5. Nội thất (Cũ)" : "5. The Cabin (Old)"} description={scriptData.initialPartsInteriorPrompt} imageSrc={scriptData.headerImages?.initialPartsInterior} isLoading={!!scriptData.isGeneratingHeader?.initialPartsInterior} aspectRatioClass={getAspectRatioClass()} onRetry={() => handleRetryHeaderImage('initialPartsInterior', scriptData.initialPartsInteriorPrompt)} onDelete={() => handleDeleteImage('initialPartsInterior')} onDownload={() => scriptData.headerImages?.initialPartsInterior && handleDownloadUrl(scriptData.headerImages.initialPartsInterior, 'initial_interior.png')} onPreview={() => setPreviewImage(scriptData.headerImages?.initialPartsInterior || null)} onEdit={() => openHeaderEditModal('initialPartsInterior')} onUpload={(file) => handleUploadHeaderImage('initialPartsInterior', file)} />
                            </div>

                            {/* COLUMN 2: AFTER */}
                            <div className="space-y-8 bg-luxury-panel/30 p-6 rounded-lg border border-gold-900/30">
                                <h3 className="text-center text-gold-500 font-serif italic text-lg border-b border-gold-800 pb-4 mb-4">{displayLanguage === 'vi' ? 'TRẠNG THÁI HOÀN THIỆN (Mới)' : 'FINAL STATE (The New)'}</h3>
                                
                                <HeaderImageCard title={displayLanguage === 'vi' ? "6. Xe (Hoàn thiện)" : "6. Vehicle (Restored)"} description={scriptData.finalVehiclePrompt} imageSrc={scriptData.headerImages?.finalVehicle} isLoading={!!scriptData.isGeneratingHeader?.finalVehicle} aspectRatioClass={getAspectRatioClass()} onRetry={() => handleRetryHeaderImage('finalVehicle', scriptData.finalVehiclePrompt)} onDelete={() => handleDeleteImage('finalVehicle')} onDownload={() => scriptData.headerImages?.finalVehicle && handleDownloadUrl(scriptData.headerImages.finalVehicle, 'final_vehicle.png')} onPreview={() => setPreviewImage(scriptData.headerImages?.finalVehicle || null)} onEdit={() => openHeaderEditModal('finalVehicle')} onUpload={(file) => handleUploadHeaderImage('finalVehicle', file)} />

                                <HeaderImageCard title={displayLanguage === 'vi' ? "7. Động cơ (Mới)" : "7. The Heart (New)"} description={scriptData.finalPartsEnginePrompt} imageSrc={scriptData.headerImages?.finalPartsEngine} isLoading={!!scriptData.isGeneratingHeader?.finalPartsEngine} aspectRatioClass={getAspectRatioClass()} onRetry={() => handleRetryHeaderImage('finalPartsEngine', scriptData.finalPartsEnginePrompt)} onDelete={() => handleDeleteImage('finalPartsEngine')} onDownload={() => scriptData.headerImages?.finalPartsEngine && handleDownloadUrl(scriptData.headerImages.finalPartsEngine, 'final_engine.png')} onPreview={() => setPreviewImage(scriptData.headerImages?.finalPartsEngine || null)} onEdit={() => openHeaderEditModal('finalPartsEngine')} onUpload={(file) => handleUploadHeaderImage('finalPartsEngine', file)} />
                                
                                <HeaderImageCard title={displayLanguage === 'vi' ? "8. Khung sườn (Mới)" : "8. The Bones (New)"} description={scriptData.finalPartsFramePrompt} imageSrc={scriptData.headerImages?.finalPartsFrame} isLoading={!!scriptData.isGeneratingHeader?.finalPartsFrame} aspectRatioClass={getAspectRatioClass()} onRetry={() => handleRetryHeaderImage('finalPartsFrame', scriptData.finalPartsFramePrompt)} onDelete={() => handleDeleteImage('finalPartsFrame')} onDownload={() => scriptData.headerImages?.finalPartsFrame && handleDownloadUrl(scriptData.headerImages.finalPartsFrame, 'final_frame.png')} onPreview={() => setPreviewImage(scriptData.headerImages?.finalPartsFrame || null)} onEdit={() => openHeaderEditModal('finalPartsFrame')} onUpload={(file) => handleUploadHeaderImage('finalPartsFrame', file)} />

                                <HeaderImageCard title={displayLanguage === 'vi' ? "9. Thân vỏ (Mới)" : "9. The Face (New)"} description={scriptData.finalPartsBodyPrompt} imageSrc={scriptData.headerImages?.finalPartsBody} isLoading={!!scriptData.isGeneratingHeader?.finalPartsBody} aspectRatioClass={getAspectRatioClass()} onRetry={() => handleRetryHeaderImage('finalPartsBody', scriptData.finalPartsBodyPrompt)} onDelete={() => handleDeleteImage('finalPartsBody')} onDownload={() => scriptData.headerImages?.finalPartsBody && handleDownloadUrl(scriptData.headerImages.finalPartsBody, 'final_body.png')} onPreview={() => setPreviewImage(scriptData.headerImages?.finalPartsBody || null)} onEdit={() => openHeaderEditModal('finalPartsBody')} onUpload={(file) => handleUploadHeaderImage('finalPartsBody', file)} />
                                
                                <HeaderImageCard title={displayLanguage === 'vi' ? "10. Nội thất (Mới)" : "10. The Cabin (New)"} description={scriptData.finalPartsInteriorPrompt} imageSrc={scriptData.headerImages?.finalPartsInterior} isLoading={!!scriptData.isGeneratingHeader?.finalPartsInterior} aspectRatioClass={getAspectRatioClass()} onRetry={() => handleRetryHeaderImage('finalPartsInterior', scriptData.finalPartsInteriorPrompt)} onDelete={() => handleDeleteImage('finalPartsInterior')} onDownload={() => scriptData.headerImages?.finalPartsInterior && handleDownloadUrl(scriptData.headerImages.finalPartsInterior, 'final_interior.png')} onPreview={() => setPreviewImage(scriptData.headerImages?.finalPartsInterior || null)} onEdit={() => openHeaderEditModal('finalPartsInterior')} onUpload={(file) => handleUploadHeaderImage('finalPartsInterior', file)} />
                            </div>
                        </div>
                    </div>

                    {/* Scenes List */}
                    {renderScenes()}

                    <div className="text-center text-gold-800 text-sm mt-10 font-serif italic">{displayLanguage === 'vi' ? '— KẾT THÚC KỊCH BẢN —' : '— END OF SCRIPT —'}</div>
                </div>
            )}
            
            {/* --- MODALS --- */}

            {/* API Key Modal */}
            {showKeyModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
                    <div className="bg-luxury-panel border border-gold-600 p-6 rounded-lg w-full max-w-md shadow-[0_0_30px_rgba(0,0,0,0.8)]">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-gold-400 font-serif text-xl uppercase tracking-widest flex items-center gap-2">
                                <Key size={18}/> API Key Manager
                            </h3>
                            <button onClick={() => setShowKeyModal(false)} className="text-gray-400 hover:text-white">
                                <X size={20} />
                            </button>
                        </div>
                        
                        <p className="text-gray-400 text-xs mb-4">
                            Thêm nhiều API Key để tự động chuyển đổi khi hết hạn mức (Quota Exceeded). Key được lưu an toàn trong trình duyệt của bạn.
                        </p>

                        {/* Input */}
                        <div className="flex gap-2 mb-6">
                            <input 
                                type="text"
                                value={newKeyInput}
                                onChange={(e) => setNewKeyInput(e.target.value)}
                                placeholder="Paste Gemini API Key here..."
                                className="flex-1 bg-black border border-gold-800 rounded p-2 text-white text-xs focus:border-gold-500 outline-none"
                            />
                            <button 
                                onClick={handleAddKey}
                                disabled={!newKeyInput.trim()}
                                className="bg-gold-600 text-black px-3 py-2 rounded font-bold hover:bg-gold-500 disabled:opacity-50"
                            >
                                <Plus size={16} />
                            </button>
                        </div>

                        {/* Key List */}
                        <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar">
                            {apiKeys.length === 0 ? (
                                <p className="text-gray-600 text-center text-xs italic">Chưa có key nào. Đang dùng mặc định (nếu có).</p>
                            ) : (
                                apiKeys.map((key, index) => (
                                    <div key={index} className="flex justify-between items-center bg-black/50 p-2 rounded border border-gray-800">
                                        <span className="text-gray-300 text-xs font-mono">
                                            {key.substring(0, 8)}...{key.substring(key.length - 6)}
                                        </span>
                                        <button 
                                            onClick={() => handleRemoveKey(index)}
                                            className="text-red-500 hover:text-red-400"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Preview Modal */}
            {previewImage && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-8" onClick={() => setPreviewImage(null)}><div className="relative max-w-full max-h-full"><img src={previewImage} alt="Preview" className="max-w-full max-h-[90vh] object-contain rounded shadow-[0_0_50px_rgba(212,175,55,0.2)] border border-gold-900" /><button onClick={() => setPreviewImage(null)} className="absolute -top-4 -right-4 bg-gold-600 text-black rounded-full p-2 hover:bg-gold-500 transition-colors shadow-lg"><X size={20} /></button></div></div>)}
            {editTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"><div className="bg-luxury-panel border border-gold-600 p-6 rounded-lg w-full max-w-lg shadow-[0_0_30px_rgba(0,0,0,0.8)]"><h3 className="text-gold-400 font-serif text-xl mb-4 uppercase tracking-widest flex items-center gap-2"><Sparkles size={18}/> {displayLanguage === 'vi' ? 'Chỉnh sửa hình ảnh (AI)' : 'Edit Image (AI)'}</h3><p className="text-gray-400 text-xs mb-4">{displayLanguage === 'vi' ? 'Nhập lệnh chỉnh sửa để AI thực hiện thay đổi trên hình ảnh hiện tại (Ví dụ: "Đổi màu xe sang đỏ", "Thêm ánh sáng đèn neon").' : 'Enter edit prompt for AI to modify the current image (e.g., "Change car color to red", "Add neon lighting").'}</p><textarea value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)} placeholder={displayLanguage === 'vi' ? "Nhập yêu cầu chỉnh sửa..." : "Enter edit request..."} className="w-full h-32 bg-black border border-gold-800 rounded p-3 text-white focus:border-gold-500 outline-none resize-none mb-6" /><div className="flex justify-end gap-3"><button onClick={() => setEditTarget(null)} className="px-4 py-2 text-gray-400 hover:text-white transition-colors text-sm" disabled={isProcessingEdit}>{displayLanguage === 'vi' ? 'HỦY BỎ' : 'CANCEL'}</button><button onClick={submitEditImage} disabled={isProcessingEdit || !editPrompt.trim()} className="px-6 py-2 bg-gold-600 text-black font-bold rounded hover:bg-gold-500 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">{isProcessingEdit ? <Loader2 className="animate-spin" size={16}/> : <Check size={16}/>}{isProcessingEdit ? (displayLanguage === 'vi' ? 'ĐANG XỬ LÝ...' : 'PROCESSING...') : (displayLanguage === 'vi' ? 'XÁC NHẬN' : 'CONFIRM')}</button></div></div></div>)}
            </div>
        </div>
      </div>
    </div>
  );
};

export default App;
