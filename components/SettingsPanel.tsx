
import React, { useState, useRef } from 'react';
import { AppSettings, AspectRatio, SceneCount, VehicleAnalysis } from '../types';
import { Clapperboard, Film, LayoutTemplate, Loader2, Upload, Search, Car, X, Image as ImageIcon, Eye, RefreshCw, Trash2 } from 'lucide-react';

interface SettingsPanelProps {
  settings: AppSettings;
  onSettingsChange: (newSettings: AppSettings) => void;
  idea: string;
  onIdeaChange: (idea: string) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  onAnalyze: (file: string | null) => Promise<void>;
  isAnalyzing: boolean;
  analysisResult: VehicleAnalysis | null;
  onUpdateAnalysis: (text: string, lang: 'en' | 'vi') => void;
  uploadedImage: string | null;
  onUploadImage: (file: string | null) => void;
  onPreviewImage: (image: string) => void;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  onSettingsChange,
  idea,
  onIdeaChange,
  onGenerate,
  isGenerating,
  onAnalyze,
  isAnalyzing,
  analysisResult,
  onUpdateAnalysis,
  uploadedImage,
  onUploadImage,
  onPreviewImage
}) => {
  const [customCount, setCustomCount] = useState<string>('');
  const [activeAnalysisTab, setActiveAnalysisTab] = useState<'vi' | 'en'>('vi');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSceneCountClick = (count: SceneCount) => {
    if (count === 'custom') {
      onSettingsChange({ ...settings, isCustomCount: true });
    } else {
      onSettingsChange({ ...settings, sceneCount: count, isCustomCount: false });
    }
  };

  const handleCustomCountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setCustomCount(val);
    const num = parseInt(val, 10);
    if (!isNaN(num) && num > 0) {
      onSettingsChange({ ...settings, sceneCount: num, isCustomCount: true });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        onUploadImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col h-full p-6 space-y-6 overflow-y-auto bg-luxury-panel border-r border-gold-700/30 custom-scrollbar">
      
      {/* Header */}
      <div className="space-y-1 text-center border-b border-gold-900 pb-4">
        <h1 className="text-2xl font-serif font-bold text-gold-500 tracking-wider">
          RESTORE AI
        </h1>
        <p className="text-[10px] uppercase tracking-[0.2em] text-gold-600/70">
          Automotive Scripting Engine
        </p>
      </div>

      {/* Idea Input */}
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-gold-400 font-bold tracking-wide text-xs">
          <Clapperboard size={14} /> Ý TƯỞNG KỊCH BẢN
        </label>
        <textarea
          value={idea}
          onChange={(e) => onIdeaChange(e.target.value)}
          placeholder="Nhập ý tưởng phục hồi xe (VD: Honda Cub 81 tìm thấy trong kho...)"
          className="w-full h-24 bg-black border border-gold-700/50 rounded p-3 text-gray-300 focus:border-gold-500 focus:outline-none resize-none text-xs placeholder-gray-700"
        />
      </div>

      {/* Upload & Analyze Section */}
      <div className="space-y-3 bg-black/40 p-3 rounded border border-gold-900/50">
        <label className="flex items-center gap-2 text-gold-400 font-bold tracking-wide text-xs">
            <Car size={14} /> HÌNH ẢNH XE & PHÂN TÍCH
        </label>

        {/* Upload Area */}
        <div className="flex gap-3 items-start">
            <div className="w-20 h-20 bg-luxury-panel border border-dashed border-gold-700/50 rounded flex items-center justify-center relative overflow-hidden group shrink-0">
                {uploadedImage ? (
                    <>
                        <img src={uploadedImage} alt="Uploaded" className="w-full h-full object-cover" />
                        {/* Overlay Actions */}
                        <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                             <div className="flex gap-2">
                                <button 
                                    onClick={() => onPreviewImage(uploadedImage)} 
                                    className="text-gold-400 hover:text-white"
                                    title="Xem to"
                                >
                                    <Eye size={14} />
                                </button>
                                <button 
                                    onClick={() => fileInputRef.current?.click()} 
                                    className="text-blue-400 hover:text-white"
                                    title="Thay ảnh"
                                >
                                    <RefreshCw size={14} />
                                </button>
                             </div>
                             <button 
                                onClick={() => onUploadImage(null)} 
                                className="text-red-400 hover:text-red-300"
                                title="Xóa"
                            >
                                <Trash2 size={14} />
                            </button>
                        </div>
                    </>
                ) : (
                    <button onClick={() => fileInputRef.current?.click()} className="flex flex-col items-center gap-1 text-gold-600/50 hover:text-gold-500 transition-colors w-full h-full justify-center">
                        <Upload size={16} />
                        <span className="text-[8px]">Tải ảnh</span>
                    </button>
                )}
                <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
            </div>
            
            <div className="flex-1 space-y-2">
                <button
                    onClick={() => onAnalyze(uploadedImage)}
                    disabled={isAnalyzing || (!idea && !uploadedImage)}
                    className="w-full py-2 bg-gold-900/40 border border-gold-700 text-gold-400 text-xs font-bold rounded hover:bg-gold-800 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {isAnalyzing ? <Loader2 className="animate-spin" size={12}/> : <Search size={12}/>}
                    {isAnalyzing ? 'ĐANG PHÂN TÍCH...' : 'PHÂN TÍCH XE'}
                </button>
                <p className="text-[9px] text-gray-500 italic leading-tight">
                    AI sẽ phân tích model, năm sx và đề xuất các bộ phận cần phục hồi dựa trên ảnh/ý tưởng.
                </p>
            </div>
        </div>
        
        {/* Analysis Result (Bilingual) */}
        {(analysisResult || isAnalyzing) && (
            <div className="animate-fade-in">
                <div className="flex justify-between items-center mb-1">
                   <label className="text-[10px] text-gold-600/80 uppercase tracking-wider block">Kết quả phân tích:</label>
                   <div className="flex gap-1">
                      <button 
                        onClick={() => setActiveAnalysisTab('vi')}
                        className={`text-[9px] px-2 py-0.5 rounded ${activeAnalysisTab === 'vi' ? 'bg-gold-600 text-black font-bold' : 'bg-gold-900/30 text-gold-600 hover:text-gold-400'}`}
                      >VI</button>
                      <button 
                        onClick={() => setActiveAnalysisTab('en')}
                        className={`text-[9px] px-2 py-0.5 rounded ${activeAnalysisTab === 'en' ? 'bg-gold-600 text-black font-bold' : 'bg-gold-900/30 text-gold-600 hover:text-gold-400'}`}
                      >EN</button>
                   </div>
                </div>
                
                <textarea 
                    value={activeAnalysisTab === 'vi' 
                        ? (analysisResult?.fullAnalysisTextVi || "Đang chờ kết quả...") 
                        : (analysisResult?.fullAnalysisTextEn || "Waiting for result...")
                    }
                    onChange={(e) => onUpdateAnalysis(e.target.value, activeAnalysisTab)}
                    readOnly={isAnalyzing}
                    className="w-full h-40 bg-black border border-gold-800 rounded p-2 text-gray-400 text-[11px] focus:border-gold-500 outline-none resize-none font-mono leading-tight custom-scrollbar whitespace-pre-wrap"
                />
            </div>
        )}
      </div>

      {/* Aspect Ratio */}
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-gold-400 font-bold tracking-wide text-xs">
          <LayoutTemplate size={14} /> TỶ LỆ KHUNG HÌNH
        </label>
        <div className="grid grid-cols-3 gap-2">
          {Object.values(AspectRatio).map((ratio) => (
            <button
              key={ratio}
              onClick={() => onSettingsChange({ ...settings, aspectRatio: ratio })}
              className={`py-1.5 px-2 text-xs rounded border transition-all duration-300 font-serif ${
                settings.aspectRatio === ratio
                  ? 'bg-gold-500 text-black border-gold-500 font-bold'
                  : 'bg-transparent text-gold-600 border-gold-800 hover:border-gold-500 hover:text-gold-400'
              }`}
            >
              {ratio}
            </button>
          ))}
        </div>
      </div>

      {/* Scene Count */}
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-gold-400 font-bold tracking-wide text-xs">
          <Film size={14} /> SỐ LƯỢNG CẢNH
        </label>
        <div className="grid grid-cols-4 gap-1.5">
          {[3, 5, 10, 15, 20, 30].map((count) => (
            <button
              key={count}
              onClick={() => handleSceneCountClick(count as SceneCount)}
              className={`py-1.5 text-[10px] rounded border transition-all duration-300 ${
                !settings.isCustomCount && settings.sceneCount === count
                   ? 'bg-gold-500 text-black border-gold-500 font-bold'
                   : 'bg-transparent text-gold-600 border-gold-800 hover:border-gold-500 hover:text-gold-400'
              }`}
            >
              {count}
            </button>
          ))}
          <button
             onClick={() => handleSceneCountClick('custom')}
             className={`col-span-2 py-1.5 text-[10px] rounded border transition-all duration-300 ${
                settings.isCustomCount
                   ? 'bg-gold-500 text-black border-gold-500 font-bold'
                   : 'bg-transparent text-gold-600 border-gold-800 hover:border-gold-500 hover:text-gold-400'
              }`}
          >
            TÙY CHỈNH
          </button>
        </div>
        {settings.isCustomCount && (
          <input
            type="number"
            value={customCount}
            onChange={handleCustomCountChange}
            placeholder="Số cảnh..."
            className="w-full bg-black border border-gold-700/50 rounded p-1.5 text-gold-400 focus:border-gold-500 outline-none text-xs text-center"
          />
        )}
      </div>

      <div className="flex-grow"></div>

      {/* Generate Button */}
      <button
        onClick={onGenerate}
        disabled={isGenerating || (!idea.trim() && !analysisResult)}
        className="group relative w-full py-3 bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 text-black font-bold uppercase tracking-widest rounded shadow-[0_0_20px_rgba(212,175,55,0.2)] hover:shadow-[0_0_30px_rgba(212,175,55,0.5)] transition-all duration-500 disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden"
      >
        <span className="relative z-10 flex items-center justify-center gap-2 text-sm">
          {isGenerating ? <Loader2 className="animate-spin" size={16} /> : null}
          {isGenerating ? 'ĐANG VIẾT...' : 'TẠO KỊCH BẢN'}
        </span>
        <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out"></div>
      </button>

    </div>
  );
};

export default SettingsPanel;
