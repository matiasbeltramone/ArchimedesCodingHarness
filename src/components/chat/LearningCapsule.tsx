import React, { useState } from 'react';
import { api } from '../../services/api';

interface Props {
    log: any;
    translations: any;
    language: string;
}

export default function LearningCapsule({ log, translations, language }: Props) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [rating, setRating] = useState<'good' | 'bad' | null>(log.feedback?.rating || null);
    const [comment, setComment] = useState<string>(log.feedback?.comment || '');
    const [isSubmitted, setIsSubmitted] = useState<boolean>(!!log.feedback);
    const [commentInput, setCommentInput] = useState<string>('');
    const [showCommentForm, setShowCommentForm] = useState<boolean>(false);

    // AgentSocrates suele generar textos medianos. Mostramos un preview atractivo.
    const isLong = log.message.length > 150;
    const displayMessage = isLong && !isExpanded
        ? log.message.slice(0, 150) + '...'
        : log.message;

    return (
        <div className="self-center w-full max-w-3xl my-6 animate-fade-in">
            <div className="bg-gradient-to-r from-amber-500/10 to-orange-500/5 border border-amber-500/30 rounded-2xl p-5 shadow-lg backdrop-blur-md relative overflow-hidden group transition-all duration-300 hover:border-amber-500/50">

                {/* Decoración visual */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>

                <div className="flex items-start gap-4 relative z-10">
                    <div className="flex-shrink-0 w-10 h-10 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-xl shadow-inner">
                        🦉
                    </div>

                    <div className="flex-1 pt-1">
                        <h4 className="text-amber-400 font-bold text-xs uppercase tracking-wider mb-2">
                            Socratic Insight
                        </h4>

                        <div className="text-amber-100/90 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                            {displayMessage}
                        </div>

                        {isLong && (
                            <button
                                onClick={() => setIsExpanded(!isExpanded)}
                                className="mt-3 text-xs font-bold text-amber-500 hover:text-amber-400 flex items-center gap-1 transition-colors focus:outline-none"
                            >
                                {isExpanded ? '▲ ' + translations.showLess : '▼ Profundizar'}
                            </button>
                        )}

                        {/* Socrates Feedback Survey */}
                        {(() => {
                            const runId = log.runId || log.meta?.runId;
                            if (!runId) return null;
                            return (
                                <div className="mt-4 pt-3 border-t border-amber-500/20 flex flex-col gap-2">
                                    <div className="flex items-center justify-between text-[11px] text-amber-400/70">
                                        <span>{language === 'es' ? '¿Te resultó útil esta recomendación?' : 'Did you find this recommendation helpful?'}</span>
                                        {isSubmitted && (
                                            <span className="text-emerald-400 font-bold flex items-center gap-1">
                                                ✓ {language === 'es' ? 'Feedback guardado' : 'Feedback saved'}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <button
                                            onClick={async () => {
                                                setRating('good');
                                                setIsSubmitted(true);
                                                setShowCommentForm(true);
                                                await api.submitFeedback(runId, 'AgentSocrates', 'good', comment);
                                            }}
                                            className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold transition flex items-center gap-1.5 ${
                                                rating === 'good'
                                                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                                                : 'bg-white/5 border-white/10 hover:bg-white/10 text-amber-200/80'
                                            }`}
                                        >
                                            👍 {language === 'es' ? 'Útil' : 'Helpful'}
                                        </button>
                                        <button
                                            onClick={async () => {
                                                setRating('bad');
                                                setIsSubmitted(true);
                                                setShowCommentForm(true);
                                                await api.submitFeedback(runId, 'AgentSocrates', 'bad', comment);
                                            }}
                                            className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold transition flex items-center gap-1.5 ${
                                                rating === 'bad'
                                                ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                                                : 'bg-white/5 border-white/10 hover:bg-white/10 text-amber-200/80'
                                            }`}
                                        >
                                            👎 {language === 'es' ? 'No útil' : 'Not helpful'}
                                        </button>
                                    </div>
                                    {showCommentForm && (
                                        <form onSubmit={async (e) => {
                                            e.preventDefault();
                                            if (!rating) return;
                                            await api.submitFeedback(runId, 'AgentSocrates', rating, commentInput);
                                            setComment(commentInput);
                                            setCommentInput('');
                                            setShowCommentForm(false);
                                        }} className="flex items-center gap-2 mt-1">
                                            <input
                                                type="text"
                                                placeholder={language === 'es' ? 'Comentario o sugerencia (opcional)' : 'Comment or suggestion (optional)'}
                                                value={commentInput}
                                                onChange={(e) => setCommentInput(e.target.value)}
                                                className="flex-1 px-3 py-1 bg-black/40 border border-amber-500/20 rounded-lg text-[11px] text-amber-100 placeholder-amber-500/50 focus:outline-none focus:border-amber-500 transition"
                                            />
                                            <button type="submit" className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-lg text-[11px] transition">
                                                {language === 'es' ? 'Enviar' : 'Send'}
                                            </button>
                                        </form>
                                    )}
                                    {comment && !showCommentForm && (
                                        <div className="mt-1 text-[11px] text-amber-200/60 bg-black/20 border border-amber-500/10 rounded-lg p-2 font-medium italic flex justify-between items-center">
                                            <span>"{comment}"</span>
                                            <button 
                                                onClick={() => {
                                                    setCommentInput(comment);
                                                    setShowCommentForm(true);
                                                }} 
                                                className="text-[10px] text-amber-400 hover:underline ml-2"
                                            >
                                                {language === 'es' ? 'Editar' : 'Edit'}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })()}
                    </div>
                </div>
            </div>
        </div>
    );
}