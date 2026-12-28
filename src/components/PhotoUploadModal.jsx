import { useRef, useState, useEffect } from 'react';
import { UploadCloud, X, Image as ImageIcon, Loader2, Check } from 'lucide-react';

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

// Crop gambar menjadi rasio 1:1 (center-crop) ukuran 800x800 sebelum upload
function cropImageToSquareBlob(file, size = 800) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;

        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) return reject(new Error('Gagal memproses gambar 1:1'));
            resolve(blob);
          },
          'image/jpeg',
          0.9
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('File gambar tidak valid'));
    };
    img.src = objectUrl;
  });
}

export default function PhotoUploadModal({ isOpen, onClose, currentUrl, currentFileName, onUploaded }) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedFile(null);
      setPreviewUrl(currentUrl || '');
      setFileName(currentFileName || '');
      setError('');
      setIsDragging(false);
    }
  }, [isOpen, currentUrl, currentFileName]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!isOpen) return null;

  const handleFilePick = (file) => {
    setError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('File harus berupa gambar (JPG, PNG, WEBP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Ukuran gambar maksimal 10 MB.');
      return;
    }

    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(file);
    setFileName(file.name);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFilePick(file);
  };

  const handleUploadAndUse = async () => {
    // Jika tidak memilih file baru tapi sudah ada URL lama, cukup tutup modal
    if (!selectedFile && currentUrl) {
      onClose();
      return;
    }
    if (!selectedFile) {
      setError('Silakan pilih atau tarik gambar ke dalam kotak 1:1 terlebih dahulu.');
      return;
    }
    if (!CLOUD_NAME || !UPLOAD_PRESET) {
      setError('VITE_CLOUDINARY_CLOUD_NAME atau VITE_CLOUDINARY_UPLOAD_PRESET belum diatur di .env.');
      return;
    }

    setUploading(true);
    setError('');
    try {
      const squareBlob = await cropImageToSquareBlob(selectedFile, 800);
      const formData = new FormData();
      formData.append('file', squareBlob, selectedFile.name);
      formData.append('upload_preset', UPLOAD_PRESET);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'Gagal mengunggah gambar ke Cloudinary');
      }

      onUploaded({
        url: data.secure_url,
        fileName: selectedFile.name,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal mengunggah foto.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header Modal */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-madrasah-600" />
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Upload Foto Kandidat (1:1)</h3>
              <p className="text-[11px] text-slate-500">
                Drag & drop atau klik kotak di bawah untuk memilih foto
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body Modal */}
        <div className="p-5 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2.5 rounded-lg">
              {error}
            </div>
          )}

          {/* Frame 1:1 Drag & Drop / Click */}
          <div
            onClick={() => !uploading && fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative w-full aspect-square max-w-[300px] mx-auto rounded-2xl border-2 border-dashed cursor-pointer overflow-hidden flex flex-col items-center justify-center transition ${
              isDragging
                ? 'border-madrasah-500 bg-madrasah-50 scale-[1.01]'
                : previewUrl
                ? 'border-madrasah-400 bg-slate-100'
                : 'border-slate-300 bg-slate-50 hover:border-madrasah-400 hover:bg-madrasah-50/40'
            }`}
          >
            {previewUrl ? (
              <>
                <img
                  src={previewUrl}
                  alt="Preview 1:1"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/0 hover:bg-black/40 transition flex items-center justify-center group">
                  <span className="opacity-0 group-hover:opacity-100 bg-white/95 text-slate-800 text-xs font-semibold px-3 py-1.5 rounded-lg shadow transition">
                    Klik atau Drop untuk Ganti Foto
                  </span>
                </div>
              </>
            ) : (
              <div className="text-center p-6 space-y-2">
                <div className="w-12 h-12 mx-auto rounded-xl bg-madrasah-100 text-madrasah-700 flex items-center justify-center">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  Ketuk untuk Pilih Foto dari Galeri
                </p>
                <p className="text-xs text-slate-400">
                  atau tarik &amp; lepas gambar di sini (PC/Laptop)
                </p>
                <span className="inline-block text-[10px] font-semibold bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full">
                  Rasio Otomatis 1:1 (JPG / PNG / WEBP)
                </span>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
          </div>

          {fileName && (
            <p className="text-center text-xs text-slate-600 truncate px-2">
              File dipilih: <strong className="text-slate-800">{fileName}</strong>
            </p>
          )}
        </div>

        {/* Footer Modal */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200 transition"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleUploadAndUse}
            disabled={uploading || (!selectedFile && !currentUrl)}
            className="bg-madrasah-600 hover:bg-madrasah-700 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg inline-flex items-center gap-1.5 transition"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Mengunggah...
              </>
            ) : selectedFile ? (
              <>
                <Check className="w-4 h-4" /> Upload & Gunakan Foto
              </>
            ) : (
              <>
                <Check className="w-4 h-4" /> Tutup
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
