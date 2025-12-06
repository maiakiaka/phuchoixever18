
import React, { useState, useEffect } from 'react';
import { SceneData, AspectRatio } from '../types';
import { ArrowRight, Camera, RefreshCw, ImagePlus, Eye, Edit2, Download, Anchor, Volume2, Wrench, FileVideo, Copy, Check, Lock, Unlock, Save, Timer, Clock } from 'lucide-react';

interface SceneViewProps {
  scene: SceneData;
  aspectRatio: AspectRatio;
  onGenerateImage: (sceneNumber: number, type: 'start' | 'end', prompt: string) => void;
  onPreview: (url: string) => void;
  onEdit: (sceneNumber: number, type: 'start' | 'end') => void;
  onDownload: (url: string, filename: string) => void;
  isFirstScene: boolean;
  language: 'en' | 'vi';
  onUpdate: (updates: Partial<SceneData>) => void;
}

// Helper component for expandable text
const ExpandableText: React.FC<{ text: string; className?: string; isEditing?: boolean; value?: string; onChange?: (val: string) => void }> = ({ text, className = "", isEditing, value, onChange }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (isEditing && onChange) {
      return (
          <textarea 
            value={value} 
            onChange={(e) => onChange(e.target.value)} 
            className="w-full bg-black/50 border border-gold-700/50 rounded p-1 text-xs text-gray-300 focus:border-gold-500 outline-none resize-none h-20"
          />
      )
  }

  return (
    <div 
      onClick={() => setIsExpanded(!isExpanded)} 
      className={`cursor-pointer transition-all ${className} group/text`}
      title="Click để xem toàn bộ / Click to expand"
    >
      <p className={`${isExpanded ? '' : 'line-clamp-2'} transition-all`}>
        {text}
      </p>
      {!isExpanded && text.length > 80 && (
        <span className="text-[9px] text-gold-600/50 opacity-0 group-hover/text:opacity-100 transition-opacity block mt-1">
           (Click xem thêm...)
        </span>
      )}
    </div>
  );
};

// Helper to format Veo Prompt with Bold Tags
const FormattedVeoText: React.FC<{ text: string }> = ({ text }) => {
    if (!text) return null;
    
    // Split text by **...** pattern
    const parts = text.split(/(\*\*.*?\*\*)/g);
    
    return (
        <span>
            {parts.map((part, index) => {
                if (part.startsWith('**') && part.endsWith('**')) {
                    // Remove asterisks and style
                    return <span key={index} className="text-gold-400 font-bold block mt-1 mb-0.5">{part.slice(2, -2)}</span>;
                }
                return <span key={index}>{part}</span>;
            })}
        </span>
    );
};


const SceneView: React.FC<SceneViewProps> = ({
  scene,
  aspectRatio,
  onGenerateImage,
  onPreview,
  onEdit,
  onDownload,
  isFirstScene,
  language,
  onUpdate
}) => {
  const [copied, setCopied] = useState(false);
  const [isEditingMode, setIsEditingMode] = useState(false);
  
  // Local state for editing fields
  const [editData, setEditData] = useState<Partial<SceneData>>({});

  // Sync state when entering edit mode or scene prop updates (if not editing)
  useEffect(() => {
      if (!isEditingMode) {
          setEditData({
              startFrame: { ...scene.startFrame },
              endFrame: { ...scene.endFrame },
              veoPromptEn: scene.veoPromptEn,
              veoPromptVi: scene.veoPromptVi,
              isTimelapse: scene.isTimelapse,
              toolsUsedEn: scene.toolsUsedEn,
              toolsUsedVi: scene.toolsUsedVi,
              technicalMethodEn: scene.technicalMethodEn,
              technicalMethodVi: scene.technicalMethodVi,
              audioDescriptionEn: scene.audioDescriptionEn,
              audioDescriptionVi: scene.audioDescriptionVi,
              sfxDetailsEn: scene.sfxDetailsEn,
              sfxDetailsVi: scene.sfxDetailsVi,
              cameraMovementEn: scene.cameraMovementEn,
              cameraMovementVi: scene.cameraMovementVi
          });
      }
  }, [scene, isEditingMode]);

  // Determine Aspect Ratio Style
  const getAspectRatioClass = () => {
    switch (aspectRatio) {
      case AspectRatio.Square: return 'aspect-square';
      case AspectRatio.Portrait: return 'aspect-[9/16]';
      case AspectRatio.Landscape: return 'aspect-video';
      default: return 'aspect-video';
    }
  };

  const getText = (viText: string, enText: string) => {
      return language === 'vi' ? viText : enText;
  }

  // Get current active Veo Prompt based on language + fallback for old saves
  const currentVeoPrompt = language === 'vi' 
      ? (scene.veoPromptVi || scene.veoPrompt) 
      : (scene.veoPromptEn || scene.veoPrompt);

  const hasStartImage = !!scene.imageData?.start;
  const hasEndImage = !!scene.imageData?.end;

  const handleCopyVeo = () => {
      const textToCopy = currentVeoPrompt || "";
      navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveEdit = () => {
      onUpdate(editData);
      setIsEditingMode(false);
  };

  // Helper to handle nested updates
  const updateStartFrame = (field: keyof typeof scene.startFrame, val: string) => {
      setEditData(prev => ({
          ...prev,
          startFrame: { ...prev.startFrame!, [field]: val }
      }));
  };

  const updateEndFrame = (field: keyof typeof scene.endFrame, val: string) => {
      setEditData(prev => ({
          ...prev,
          endFrame: { ...prev.endFrame!, [field]: val }
      }));
  };

  // Helper to translate Source Tag to User Friendly Text
  const getSourceDisplayName = (sourceTag: string | undefined) => {
      if (!sourceTag) return isFirstScene ? '' : (language === 'vi' ? 'Nguồn: Cảnh trước' : 'Source: Prev Scene');
      
      const mapVi: Record<string, string> = {
          'PREV_SCENE': 'Nguồn: Endframe cảnh trước',
          'REF_WORKSHOP': 'Tham chiếu: Xưởng / Gara',
          'REF_INITIAL_VEHICLE': 'Tham chiếu: Xe (Cũ)',
          'REF_FINAL_VEHICLE': 'Tham chiếu: Xe (Mới)',
          'REF_INITIAL_ENGINE': 'Tham chiếu: Động cơ (Cũ)',
          'REF_FINAL_ENGINE': 'Tham chiếu: Động cơ (Mới)',
          'REF_INITIAL_FRAME': 'Tham chiếu: Khung sườn (Cũ)',
          'REF_FINAL_FRAME': 'Tham chiếu: Khung sườn (Mới)',
          'REF_INITIAL_BODY': 'Tham chiếu: Thân vỏ (Cũ)',
          'REF_FINAL_BODY': 'Tham chiếu: Thân vỏ (Mới)',
          'REF_INITIAL_INTERIOR': 'Tham chiếu: Nội thất (Cũ)',
          'REF_FINAL_INTERIOR': 'Tham chiếu: Nội thất (Mới)',
          'NONE': 'Tạo mới hoàn toàn'
      };

      const mapEn: Record<string, string> = {
          'PREV_SCENE': 'Source: Prev Scene Endframe',
          'REF_WORKSHOP': 'Ref: Workshop / Garage',
          'REF_INITIAL_VEHICLE': 'Ref: Initial Vehicle',
          'REF_FINAL_VEHICLE': 'Ref: Final Vehicle',
          'REF_INITIAL_ENGINE': 'Ref: Old Engine',
          'REF_FINAL_ENGINE': 'Ref: New Engine',
          'REF_INITIAL_FRAME': 'Ref: Old Frame',
          'REF_FINAL_FRAME': 'Ref: New Frame',
          'REF_INITIAL_BODY': 'Ref: Old Body',
          'REF_FINAL_BODY': 'Ref: New Body',
          'REF_INITIAL_INTERIOR': 'Ref: Old Interior',
          'REF_FINAL_INTERIOR': 'Ref: New Interior',
          'NONE': 'New Generation (No Ref)'
      };

      const map = language === 'vi' ? mapVi : mapEn;
      return map[sourceTag] || sourceTag;
  };

  const renderImageOverlay = (type: 'start' | 'end', hasImage: boolean, prompt: string, imageData?: string) => {
      if (scene.isGeneratingImage?.[type]) {
          return (
             <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-sm z-20">
                  <div className="flex flex-col items-center gap-2 text-gold-500">
                      <RefreshCw className="animate-spin" size={24}/>
                      <span className="text-[10px] font-bold tracking-widest uppercase">
                          {language === 'vi' ? 'Đang tạo...' : 'Generating...'}
                      </span>
                  </div>
             </div>
          );
      }

      if (!hasImage) {
          return (
            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                <button 
                    onClick={() => onGenerateImage(scene.sceneNumber, type, prompt)}
                    className="bg-gold-600 text-black px-4 py-2 rounded font-bold text-xs hover:bg-gold-500 flex items-center gap-2"
                >
                    <ImagePlus size={14}/>
                    {language === 'vi' ? 'TẠO ẢNH' : 'GENERATE'}
                </button>
            </div>
          );
      }

      return (
        <div className="absolute inset-0 bg-black/70 opacity-0 group-hover/img:opacity-100 transition-opacity flex flex-col items-center justify-center gap-3 backdrop-blur-[2px] z-10">
            {/* Row 1: Primary Actions */}
            <div className="flex gap-2">
                <button onClick={() => imageData && onPreview(imageData)} title="Xem trước" className="p-2 bg-gold-600/20 text-gold-400 border border-gold-600/50 rounded-full hover:bg-gold-500 hover:text-black hover:border-gold-500 transition-all">
                    <Eye size={16} />
                </button>
                <button onClick={() => onGenerateImage(scene.sceneNumber, type, prompt)} title="Tạo lại (AI)" className="p-2 bg-gold-600/20 text-gold-400 border border-gold-600/50 rounded-full hover:bg-gold-500 hover:text-black hover:border-gold-500 transition-all">
                    <RefreshCw size={16} />
                </button>
                <button onClick={() => onEdit(scene.sceneNumber, type)} title="Chỉnh sửa (AI)" className="p-2 bg-gold-600/20 text-gold-400 border border-gold-600/50 rounded-full hover:bg-gold-500 hover:text-black hover:border-gold-500 transition-all">
                    <Edit2 size={16} />
                </button>
            </div>
            {/* Row 2: Secondary Actions */}
            <div className="flex gap-2">
                 <button onClick={() => imageData && onDownload(imageData, `scene_${scene.sceneNumber}_${type}.png`)} title="Tải xuống" className="p-2 bg-gold-600/20 text-gold-400 border border-gold-600/50 rounded-full hover:bg-gold-500 hover:text-black hover:border-gold-500 transition-all">
                    <Download size={16} />
                 </button>
            </div>
        </div>
      );
  };

  return (
    <div className="mb-10 bg-black border border-gold-700/30 p-6 rounded-lg relative overflow-hidden group hover:border-gold-500/50 transition-colors duration-500">
      
      {/* Scene Header & Edit Toggle */}
      <div className="absolute top-0 left-0 bg-gold-600 text-black font-bold px-4 py-1 rounded-br-lg z-10 font-serif flex items-center gap-2">
        {language === 'vi' ? 'CẢNH' : 'SCENE'} {scene.sceneNumber} 
        <span className="text-xs font-sans opacity-75 ml-1 flex items-center gap-1">
             ({scene.duration})
        </span>
      </div>

      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          {/* Timelapse Badge - Gold Theme */}
          {scene.isTimelapse && !isEditingMode && (
              <div className="flex items-center gap-1 bg-gold-900/50 text-gold-400 px-2 py-1 rounded border border-gold-700/50 text-[10px] uppercase font-bold tracking-wider shadow-[0_0_10px_rgba(212,175,55,0.2)]">
                  <Timer size={12} /> Timelapse
              </div>
          )}

          {isEditingMode ? (
              <button 
                onClick={handleSaveEdit}
                className="flex items-center gap-1 bg-green-600 text-white px-3 py-1.5 rounded text-xs font-bold hover:bg-green-500 shadow-lg"
              >
                  <Save size={12}/> {language === 'vi' ? 'LƯU & KHÓA' : 'SAVE & LOCK'}
              </button>
          ) : (
              <button 
                onClick={() => setIsEditingMode(true)}
                className="flex items-center gap-1 bg-gray-800/50 text-gray-400 px-3 py-1.5 rounded text-xs hover:bg-gold-600/20 hover:text-gold-400 transition-all border border-transparent hover:border-gold-600/50"
              >
                  <Edit2 size={12}/> {language === 'vi' ? 'CHỈNH SỬA' : 'EDIT SCRIPT'}
              </button>
          )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-8">
        
        {/* TEXT CONTENT (Middle logic) */}
        <div className="lg:col-span-4 lg:col-start-5 space-y-4 order-2 lg:order-2 text-sm text-gray-300 relative">
            <div className="absolute -left-4 top-0 bottom-0 w-[1px] bg-gradient-to-b from-transparent via-gold-700/50 to-transparent hidden lg:block"></div>
            <div className="absolute -right-4 top-0 bottom-0 w-[1px] bg-gradient-to-b from-transparent via-gold-700/50 to-transparent hidden lg:block"></div>

            {/* Context */}
            <div className="space-y-1">
                <h3 className="text-gold-400 font-bold uppercase text-xs tracking-wider">
                    {language === 'vi' ? 'Bối Cảnh & Startframe' : 'Context & Startframe'}
                </h3>
                <ExpandableText 
                    text={getText(scene.startFrame.visualDescriptionVi, scene.startFrame.visualDescriptionEn)}
                    isEditing={isEditingMode}
                    value={language === 'vi' ? editData.startFrame?.visualDescriptionVi : editData.startFrame?.visualDescriptionEn}
                    onChange={(v) => language === 'vi' ? updateStartFrame('visualDescriptionVi', v) : updateStartFrame('visualDescriptionEn', v)}
                />
            </div>
            
            <div className="w-full h-[1px] bg-gold-900"></div>

            {/* Action & Camera */}
            <div className="space-y-1">
                <h3 className="text-gold-400 font-bold uppercase text-xs tracking-wider">
                    {language === 'vi' ? 'Hành Động & Camera' : 'Action & Camera'}
                </h3>
                <ExpandableText 
                    className="italic text-white" 
                    text={`"${getText(scene.startFrame.actionDetailsVi, scene.startFrame.actionDetailsEn)}"`} 
                    isEditing={isEditingMode}
                    value={language === 'vi' ? editData.startFrame?.actionDetailsVi : editData.startFrame?.actionDetailsEn}
                    onChange={(v) => language === 'vi' ? updateStartFrame('actionDetailsVi', v) : updateStartFrame('actionDetailsEn', v)}
                />
                
                {isEditingMode ? (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                        <input 
                            placeholder="Camera Movement" 
                            className="bg-black/50 border border-gray-700 rounded p-1 text-[10px]"
                            value={language === 'vi' ? editData.cameraMovementVi : editData.cameraMovementEn}
                            onChange={(e) => language === 'vi' ? setEditData(prev => ({...prev, cameraMovementVi: e.target.value})) : setEditData(prev => ({...prev, cameraMovementEn: e.target.value}))}
                        />
                        <input 
                            placeholder="Camera Angle" 
                            className="bg-black/50 border border-gray-700 rounded p-1 text-[10px]"
                            value={language === 'vi' ? editData.startFrame?.cameraAngleVi : editData.startFrame?.cameraAngleEn}
                            onChange={(e) => language === 'vi' ? updateStartFrame('cameraAngleVi', e.target.value) : updateStartFrame('cameraAngleEn', e.target.value)}
                        />
                    </div>
                ) : (
                    <p className="text-gray-500 text-xs flex items-center gap-1 mt-1">
                        <Camera size={12}/> 
                        <span className="font-bold text-gold-600/80">{getText(scene.cameraMovementVi, scene.cameraMovementEn)}</span>
                        <span className="mx-1">-</span> 
                        {getText(scene.startFrame.cameraAngleVi, scene.startFrame.cameraAngleEn)}
                    </p>
                )}
            </div>

            <div className="w-full h-[1px] bg-gold-900"></div>

            {/* Technical Specs (Tools & Methods) */}
            <div className="space-y-2 bg-luxury-panel/50 p-2 rounded border border-gold-900/50">
                 <h3 className="text-gold-400 font-bold uppercase text-xs tracking-wider flex items-center gap-1 justify-between">
                    <span className="flex items-center gap-1"><Wrench size={12} /> {language === 'vi' ? 'Thông Số Kỹ Thuật' : 'Tech Specs'}</span>
                    
                    {/* Timelapse Toggle in Edit Mode */}
                    {isEditingMode && (
                        <label className="flex items-center gap-1 cursor-pointer">
                            <input 
                                type="checkbox" 
                                checked={editData.isTimelapse} 
                                onChange={(e) => setEditData(prev => ({...prev, isTimelapse: e.target.checked}))}
                                className="accent-gold-500"
                            />
                            <span className="text-[9px] text-blue-300 font-bold">TIMELAPSE MODE</span>
                        </label>
                    )}
                </h3>
                <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                        <span className="text-gray-500 block text-[9px] uppercase">TOOL</span>
                        {isEditingMode ? (
                            <input 
                                className="w-full bg-black/50 border border-gray-700 rounded p-1 text-[10px]"
                                value={language === 'vi' ? editData.toolsUsedVi : editData.toolsUsedEn}
                                onChange={(e) => language === 'vi' ? setEditData(prev => ({...prev, toolsUsedVi: e.target.value})) : setEditData(prev => ({...prev, toolsUsedEn: e.target.value}))}
                            />
                        ) : (
                            <span className="text-gold-300">{getText(scene.toolsUsedVi, scene.toolsUsedEn) || "N/A"}</span>
                        )}
                    </div>
                    <div>
                        <span className="text-gray-500 block text-[9px] uppercase">METHOD</span>
                        {isEditingMode ? (
                            <input 
                                className="w-full bg-black/50 border border-gray-700 rounded p-1 text-[10px]"
                                value={language === 'vi' ? editData.technicalMethodVi : editData.technicalMethodEn}
                                onChange={(e) => language === 'vi' ? setEditData(prev => ({...prev, technicalMethodVi: e.target.value})) : setEditData(prev => ({...prev, technicalMethodEn: e.target.value}))}
                            />
                        ) : (
                            <span className="text-gold-300">{getText(scene.technicalMethodVi, scene.technicalMethodEn) || "N/A"}</span>
                        )}
                    </div>
                </div>
            </div>

            <div className="w-full h-[1px] bg-gold-900"></div>

            {/* Audio Section with Timeline */}
            <div className="space-y-1">
                <h3 className="text-gold-400 font-bold uppercase text-xs tracking-wider flex items-center gap-1">
                    <Volume2 size={12} /> {language === 'vi' ? 'Âm Thanh & SFX' : 'Audio & SFX'}
                </h3>
                {isEditingMode ? (
                    <textarea 
                        className="w-full bg-black/50 border border-gray-700 rounded p-1 text-[10px] h-10"
                        value={language === 'vi' ? editData.audioDescriptionVi : editData.audioDescriptionEn}
                        onChange={(e) => language === 'vi' ? setEditData(prev => ({...prev, audioDescriptionVi: e.target.value})) : setEditData(prev => ({...prev, audioDescriptionEn: e.target.value}))}
                    />
                ) : (
                    <p className="text-xs text-gray-400 mb-1">
                        {getText(scene.audioDescriptionVi, scene.audioDescriptionEn)}
                    </p>
                )}
                
                {isEditingMode ? (
                    <textarea 
                        className="w-full bg-black/50 border border-gray-700 rounded p-1 text-[10px] font-mono h-10"
                        placeholder="SFX Timeline..."
                        value={language === 'vi' ? editData.sfxDetailsVi : editData.sfxDetailsEn}
                        onChange={(e) => language === 'vi' ? setEditData(prev => ({...prev, sfxDetailsVi: e.target.value})) : setEditData(prev => ({...prev, sfxDetailsEn: e.target.value}))}
                    />
                ) : (
                    <div className="text-[10px] text-gold-600/80 bg-black/50 p-1.5 rounded font-mono">
                        {getText(scene.sfxDetailsVi, scene.sfxDetailsEn)}
                    </div>
                )}
            </div>

            <div className="w-full h-[1px] bg-gold-900"></div>

            {/* Endframe */}
            <div className="space-y-1">
                <h3 className="text-gold-400 font-bold uppercase text-xs tracking-wider">Endframe (8s)</h3>
                <ExpandableText 
                    text={getText(scene.endFrame.visualDescriptionVi, scene.endFrame.visualDescriptionEn)} 
                    isEditing={isEditingMode}
                    value={language === 'vi' ? editData.endFrame?.visualDescriptionVi : editData.endFrame?.visualDescriptionEn}
                    onChange={(v) => language === 'vi' ? updateEndFrame('visualDescriptionVi', v) : updateEndFrame('visualDescriptionEn', v)}
                />
            </div>

            {/* VEO PROMPT SECTION (Updated) */}
            <div className="mt-4 pt-4 border-t border-gold-600/30">
                 <div className="flex items-center justify-between mb-2">
                    <h3 className="text-gold-500 font-bold uppercase text-xs tracking-widest flex items-center gap-1">
                        <FileVideo size={14} /> VEO PROMPT (MASTER SCRIPT)
                    </h3>
                    {!isEditingMode && (
                        <button 
                            onClick={handleCopyVeo}
                            className="text-[10px] flex items-center gap-1 bg-gold-900/40 px-2 py-1 rounded text-gold-400 hover:text-white hover:bg-gold-700 transition-colors"
                        >
                            {copied ? <Check size={10} /> : <Copy size={10} />}
                            {copied ? (language === 'vi' ? 'Đã chép' : 'Copied') : (language === 'vi' ? 'Sao chép' : 'Copy')}
                        </button>
                    )}
                 </div>
                 {isEditingMode ? (
                     <textarea 
                        className="w-full h-40 bg-black border border-gold-800 rounded p-2 text-gray-300 text-[11px] focus:border-gold-500 outline-none resize-none leading-relaxed"
                        value={language === 'vi' ? editData.veoPromptVi : editData.veoPromptEn}
                        onChange={(e) => language === 'vi' ? setEditData(prev => ({...prev, veoPromptVi: e.target.value})) : setEditData(prev => ({...prev, veoPromptEn: e.target.value}))}
                        placeholder={language === 'vi' ? "Kịch bản tổng hợp cho Veo..." : "Narrative master script for Veo..."}
                     />
                 ) : (
                     <div className="bg-black/80 border border-gold-800 p-3 rounded text-[11px] text-gray-400 font-sans leading-relaxed break-words h-auto max-h-60 overflow-y-auto custom-scrollbar select-all">
                        {/* Use Formatted Text Component to render Bold Tags */}
                        <FormattedVeoText text={currentVeoPrompt || ""} />
                     </div>
                 )}
            </div>

        </div>

        {/* START FRAME IMAGE */}
        <div className="lg:col-span-4 lg:col-start-1 order-1 lg:order-1 flex flex-col gap-2">
            <div className="text-gold-500 text-xs font-bold uppercase tracking-widest text-center mb-1">Start Frame</div>
            <div className={`relative w-full ${getAspectRatioClass()} bg-luxury-panel border border-gold-900 rounded overflow-hidden flex items-center justify-center group/img`}>
                {scene.imageData?.start ? (
                    <img src={scene.imageData.start} alt="Start Frame" className="w-full h-full object-cover" />
                ) : (
                    <div className="text-center p-4 flex flex-col items-center justify-center h-full w-full">
                        <p className="text-gray-600 text-xs mb-2">{language === 'vi' ? 'Chưa có hình ảnh' : 'No image'}</p>
                        
                        {/* Dynamic Source Label */}
                        <div className="flex flex-col items-center gap-1 bg-gold-900/20 px-3 py-2 rounded border border-gold-800/30 w-full max-w-[180px]">
                            <Anchor size={12} className="text-gold-600"/>
                            <span className="text-gold-500 text-[9px] uppercase font-bold text-center leading-tight">
                                {getSourceDisplayName(scene.startFrame.imageInputSource)}
                            </span>
                        </div>
                    </div>
                )}
                {renderImageOverlay('start', hasStartImage, scene.startFrame.imagePrompt, scene.imageData?.start)}
            </div>
            
            <div className="text-[9px] text-gray-600 uppercase mt-1">Image Prompt:</div>
            <ExpandableText 
                text={scene.startFrame.imagePrompt} 
                className="text-[10px] text-gray-600" 
                isEditing={isEditingMode}
                value={editData.startFrame?.imagePrompt}
                onChange={(v) => updateStartFrame('imagePrompt', v)}
            />
        </div>

        {/* END FRAME IMAGE */}
        <div className="lg:col-span-4 lg:col-start-9 order-3 lg:order-3 flex flex-col gap-2">
            <div className="text-gold-500 text-xs font-bold uppercase tracking-widest text-center mb-1">End Frame</div>
            <div className={`relative w-full ${getAspectRatioClass()} bg-luxury-panel border border-gold-900 rounded overflow-hidden flex items-center justify-center group/img`}>
                {scene.imageData?.end ? (
                    <img src={scene.imageData.end} alt="End Frame" className="w-full h-full object-cover" />
                ) : (
                    <div className="text-center p-4">
                        <p className="text-gray-600 text-xs mb-2">{language === 'vi' ? 'Chưa có hình ảnh' : 'No image'}</p>
                    </div>
                )}
                {renderImageOverlay('end', hasEndImage, scene.endFrame.imagePrompt, scene.imageData?.end)}
            </div>
            <div className="text-[9px] text-gray-600 uppercase mt-1">Image Prompt:</div>
            <ExpandableText 
                text={scene.endFrame.imagePrompt} 
                className="text-[10px] text-gray-600"
                isEditing={isEditingMode}
                value={editData.endFrame?.imagePrompt}
                onChange={(v) => updateEndFrame('imagePrompt', v)}
            />
        </div>
      </div>

      {/* Connection Arrow */}
      <div className="hidden lg:flex absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-gold-700/20 pointer-events-none">
         <ArrowRight size={100} strokeWidth={1} />
      </div>

    </div>
  );
};

export default SceneView;
