import { useRef, type FormEvent } from 'react';

interface Props {
    prompt: string;
    setPrompt: (p: string) => void;
    selectedImage: string | null;
    setSelectedImage: (img: string | null) => void;
    isRunning: boolean;
    onSubmit: (e: FormEvent) => void;
    onStop: () => void;
    t: any;
    language: string;
}

export default function ChatInputForm({
    prompt,
    setPrompt,
    selectedImage,
    setSelectedImage,
    isRunning,
    onSubmit,
    onStop,
    t,
    language
}: Props) {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (ev) => {
                if (ev.target?.result) {
                    setSelectedImage(ev.target.result as string);
                }
            };
            reader.readAsDataURL(file);
        }
    };

    const handleRemoveImage = () => {
        setSelectedImage(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    return (
        <div className="flex flex-col">
            {/* Image Preview Banner */}
            {selectedImage && (
                <div className="px-4 py-2 border-t border-white/5 bg-gray-950/40 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <img
                            src={selectedImage}
                            alt="Preview"
                            className="w-10 h-10 rounded-lg object-cover border border-white/10"
                        />
                        <span className="text-xs text-gray-400">
                            {language === 'es' ? 'Imagen cargada lista para enviar' : 'Image loaded, ready to send'}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={handleRemoveImage}
                        className="text-xs text-red-400 hover:text-red-300 font-semibold px-2 py-1 rounded bg-red-500/10 hover:bg-red-500/20 transition"
                    >
                        {language === 'es' ? 'Eliminar' : 'Remove'}
                    </button>
                </div>
            )}

            {/* Form */}
            <form onSubmit={onSubmit} className="p-4 border-t border-white/5 bg-gray-950/20 flex gap-3 items-center">
                {/* Hidden File Input */}
                <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                />

                {/* Image Upload Button */}
                <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => fileInputRef.current?.click()}
                    className="p-3 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition disabled:opacity-50 flex items-center justify-center shrink-0"
                    title={language === 'es' ? 'Subir imagen' : 'Upload image'}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375 0 1 1-.75 0 .375 0 0 1 .75 0Z" />
                    </svg>
                </button>

                {/* Text Input */}
                <input
                    type="text"
                    value={prompt}
                    onChange={e => setPrompt(e.target.value)}
                    disabled={isRunning}
                    className="flex-1 bg-black/20 border border-white/5 rounded-xl px-4 py-3 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition disabled:opacity-50"
                    placeholder={isRunning ? t.processingPlaceholder : t.inputPlaceholder}
                />

                {/* Send Button */}
                <button
                    type="submit"
                    disabled={isRunning || (!prompt.trim() && !selectedImage)}
                    className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 disabled:opacity-50 text-white font-semibold text-sm px-6 rounded-xl transition shadow-lg shadow-indigo-600/20 py-3 shrink-0"
                >
                    {t.sendBtn}
                </button>

                {/* Stop Button */}
                {isRunning && (
                    <button
                        type="button"
                        onClick={onStop}
                        className="bg-red-600/85 hover:bg-red-600 text-white font-semibold text-sm px-6 rounded-xl transition shadow-lg shadow-red-600/20 py-3 shrink-0"
                    >
                        {language === 'es' ? 'Detener' : 'Stop'}
                    </button>
                )}
            </form>
        </div>
    );
}