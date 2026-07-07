// src/components/chat/ChatInputForm.tsx
import React, { useRef, useEffect } from 'react';

interface Props {
    prompt: string;
    setPrompt: (val: string) => void;
    selectedImage: string | null;
    setSelectedImage: (val: string | null) => void;
    isRunning: boolean;
    onSubmit: (e: React.FormEvent) => void;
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
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    // Auto-ajustar la altura del textarea
    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
        }
    }, [prompt]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        // Enviar con Enter (sin Shift)
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if ((prompt.trim() || selectedImage) && !isRunning) {
                // Ejecutamos el submit sintéticamente
                onSubmit(e as unknown as React.FormEvent);
            }
        }
    };

    // Manejo de carga de imagen
    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setSelectedImage(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
        // Reseteamos el input para permitir volver a cargar la misma imagen si se borra
        e.target.value = '';
    };

    return (
        <form
            onSubmit={onSubmit}
            className="p-4 bg-[#0d1117] border-t border-white/5 flex flex-col gap-3 relative z-10"
        >
            {/* Zona de previsualización de imagen */}
            {selectedImage && (
                <div className="relative inline-block w-24 h-24 ml-2 animate-fade-in">
                    <img
                        src={selectedImage}
                        alt="Preview"
                        className="w-full h-full object-cover rounded-lg border border-indigo-500/30 shadow-lg"
                    />
                    <button
                        type="button"
                        onClick={() => setSelectedImage(null)}
                        className="absolute -top-2 -right-2 bg-rose-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold shadow-md hover:bg-rose-400 transition-colors"
                    >
                        ✕
                    </button>
                </div>
            )}

            <div className="flex gap-3 items-end">
                {/* Contenedor principal del Input + Clip de adjuntos */}
                <div className="flex-1 flex items-center bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 transition-all p-1">

                    {/* Botón de Adjuntar Imagen */}
                    <label className="cursor-pointer p-3 text-gray-400 hover:text-indigo-400 transition-colors flex-shrink-0">
                        <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleImageUpload}
                            disabled={isRunning}
                        />
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                        </svg>
                    </label>

                    {/* Textarea Multilínea */}
                    <textarea
                        ref={textareaRef}
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={isRunning ? t.processingPlaceholder : (language === 'es' ? "Escribe tu requerimiento... (Shift + Enter para salto de línea)" : "Type your requirement... (Shift + Enter for new line)")}
                        disabled={isRunning}
                        rows={1}
                        className="w-full resize-none bg-transparent text-gray-200 placeholder-gray-500 focus:outline-none p-2 min-h-[44px] max-h-[250px] overflow-y-auto disabled:opacity-50"
                    />
                </div>

                {/* Botonera de Acción (Enviar / Detener) */}
                {isRunning ? (
                    <button
                        type="button"
                        onClick={onStop}
                        className="flex-shrink-0 h-[52px] px-5 bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-2xl font-bold text-sm hover:bg-rose-500/30 transition-colors flex items-center justify-center"
                    >
                        <span className="mr-2">⏹</span> {t.stopCycleBtn || "Detener"}
                    </button>
                ) : (
                    <button
                        type="submit"
                        disabled={(!prompt.trim() && !selectedImage) || isRunning}
                        className="flex-shrink-0 h-[52px] px-6 bg-indigo-600 text-white rounded-2xl font-bold text-sm hover:bg-indigo-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20 flex items-center justify-center"
                    >
                        {t.sendBtn || "Enviar"} <span className="ml-2">➔</span>
                    </button>
                )}
            </div>
        </form>
    );
}