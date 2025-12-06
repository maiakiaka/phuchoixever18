
import React, { useRef } from 'react';
import { Loader2, RefreshCw, Eye, Download, Edit2, Trash2, Upload, ImageIcon } from 'lucide-react';

interface HeaderImageCardProps {
  title: string;
  description: string;
  imageSrc?: string;
  isLoading: boolean;
  aspectRatioClass: string;
  onRetry: () => void;
  onDelete: () => void;
  onPreview: () => void;
  onDownload: () => void;
  onEdit: () => void;
  onUpload: (file: File) => void;
}

const HeaderImageCard: React.FC<HeaderImageCardProps> = ({
  title,
  description,
  imageSrc,
  isLoading,
  aspectRatioClass,
  onRetry,
  onDelete,
  onPreview,
  onDownload,
  onEdit,
  onUpload
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUpload(file);
    }
    // Reset input so same file can be selected again if needed
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-3 group/card">
      <span className="text-gold-600 font-bold uppercase text-xs tracking-widest border-b border-gold-800 pb-2">
        {title}
      </span>
      <p className="text-[10px] text-gray-500 italic min-h-[40px] line-clamp-3">
        {description}
      </p>

      <div className={`relative w-full ${aspectRatioClass} bg-luxury-panel border border-gold-900 rounded overflow-hidden flex items-center justify-center group/image`}>
        {isLoading ? (
          <div className="flex flex-col items-center gap-2 text-gold-600/50">
            <Loader2 className="animate-spin" size={24} />
            <span className="text-[10px] uppercase">Đang tạo ảnh...</span>
          </div>
        ) : imageSrc ? (
          <>
            <img src={imageSrc} alt={title} className="w-full h-full object-cover transition-transform duration-700 group-hover/image:scale-105" />
            
            {/* Actions Overlay */}
            <div className="absolute inset-0 bg-black/70 opacity-0 group-hover/image:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center gap-3 backdrop-blur-[2px]">
              
              {/* Row 1: Primary Actions */}
              <div className="flex gap-2">
                 <button onClick={onPreview} title="Xem trước" className="p-2 bg-gold-600/20 text-gold-400 border border-gold-600/50 rounded-full hover:bg-gold-500 hover:text-black hover:border-gold-500 transition-all">
                    <Eye size={16} />
                 </button>
                 <button onClick={onRetry} title="Tạo lại (AI)" className="p-2 bg-gold-600/20 text-gold-400 border border-gold-600/50 rounded-full hover:bg-gold-500 hover:text-black hover:border-gold-500 transition-all">
                    <RefreshCw size={16} />
                 </button>
                 <button onClick={onEdit} title="Chỉnh sửa (AI)" className="p-2 bg-gold-600/20 text-gold-400 border border-gold-600/50 rounded-full hover:bg-gold-500 hover:text-black hover:border-gold-500 transition-all">
                    <Edit2 size={16} />
                 </button>
              </div>

              {/* Row 2: Secondary Actions */}
              <div className="flex gap-2">
                 <button onClick={onDownload} title="Tải xuống" className="p-2 bg-gold-600/20 text-gold-400 border border-gold-600/50 rounded-full hover:bg-gold-500 hover:text-black hover:border-gold-500 transition-all">
                    <Download size={16} />
                 </button>
                 <button onClick={handleUploadClick} title="Tải lên ảnh khác" className="p-2 bg-gray-800/50 text-gray-300 border border-gray-600 rounded-full hover:bg-white hover:text-black hover:border-white transition-all">
                    <Upload size={16} />
                 </button>
                 <button onClick={onDelete} title="Xóa ảnh" className="p-2 bg-red-900/20 text-red-400 border border-red-800/50 rounded-full hover:bg-red-600 hover:text-white hover:border-red-600 transition-all">
                    <Trash2 size={16} />
                 </button>
              </div>

            </div>
          </>
        ) : (
          <div className="text-center p-4 flex flex-col items-center gap-2">
            <ImageIcon className="mx-auto opacity-20" size={24} />
            <p className="text-gray-600 text-[10px]">Chưa có ảnh</p>
            
            <div className="flex gap-2 mt-2">
                 <button 
                    onClick={onRetry}
                    className="bg-gold-600/20 border border-gold-700 text-gold-500 px-3 py-1.5 rounded text-[10px] hover:bg-gold-500 hover:text-black flex items-center gap-1 transition-all"
                >
                    <RefreshCw size={12}/> TẠO LẠI
                </button>
                <button 
                    onClick={handleUploadClick}
                    className="bg-gray-800 border border-gray-700 text-gray-400 px-3 py-1.5 rounded text-[10px] hover:bg-gray-700 hover:text-white flex items-center gap-1 transition-all"
                >
                    <Upload size={12}/> TẢI LÊN
                </button>
            </div>
          </div>
        )}

        <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            accept="image/*" 
            className="hidden" 
        />
      </div>
    </div>
  );
};

export default HeaderImageCard;
