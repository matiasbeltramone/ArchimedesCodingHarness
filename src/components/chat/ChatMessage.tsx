import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import LearningCapsule from './LearningCapsule';
import LearningInsightsCard from './LearningInsightsCard';
import { api } from '../../services/api';

interface Props {
    log: any;
    translations: any;
    language: string;
    onSendSystemMessage?: (msg: string) => void;
}

export default function ChatMessage({ log, translations, language, onSendSystemMessage }: Props) {
    const isUser = log.type === 'user' || log.agent === 'Tú' || log.agent === 'You';
    const [rating, setRating] = useState<'good' | 'bad' | null>(log.feedback?.rating || null);
    const [comment, setComment] = useState<string>(log.feedback?.comment || '');
    const [isSubmitted, setIsSubmitted] = useState<boolean>(!!log.feedback);
    const [commentInput, setCommentInput] = useState<string>('');
    const [showCommentForm, setShowCommentForm] = useState<boolean>(false);

    if (log.agent === 'AgentSocrates') return <LearningCapsule log={log} translations={translations} language={language} />;

    // Intelligent separation of content: technical Markdown vs insights JSON
    let messageContent = log.message;
    let insights = null;

    if (log.agent === 'AgentCoach' && log.message.includes('"insights":')) {
        try {
            const jsonMatch = log.message.match(/\{[\s\S]*"insights"[\s\S]*\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                insights = parsed.insights;
                messageContent = log.message.replace(jsonMatch[0], '');
            }
        } catch (e) { /* If parsing fails, keep the original message */ }
    }

    const isCoach = log.agent === 'AgentCoach';
    const isCached = log.meta?.cached || false;

    if (isUser) {
        return (
            <div className="self-end max-w-[80%] flex flex-col gap-1 items-end animate-fade-in mb-4">
                <span className="text-xs text-indigo-300 font-semibold px-2">{log.agent}</span>
                <div className="bg-indigo-600/20 border border-indigo-500/30 text-white rounded-2xl rounded-tr-sm px-5 py-3 shadow-md">
                    <p className="text-sm leading-relaxed">{log.message}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="self-start w-full animate-fade-in mb-4">
            <span className="text-xs text-gray-400 font-semibold px-2 block mb-1">{log.agent}</span>
            <div className={`border rounded-2xl rounded-tl-sm px-5 py-4 text-sm leading-relaxed overflow-hidden shadow-lg transition-all duration-300 ${
                isCoach 
                ? 'bg-gradient-to-br from-slate-900/90 to-blue-950/40 border-blue-500/20' 
                : 'bg-white/5 border-white/10 text-gray-300'
            }`}>
                {isCoach && (
                    <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
                        <div className="flex items-center gap-2">
                            <span className="text-blue-400 text-lg">🛡️</span>
                            <h4 className="font-bold text-white tracking-wide">Workspace Architecture & Context</h4>
                        </div>
                        {isCached ? (
                            <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 rounded-full flex items-center gap-1 font-medium animate-pulse">
                                ⚡ Restored from Cache
                            </span>
                        ) : (
                            <span className="text-xs bg-blue-500/10 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded-full flex items-center gap-1 font-medium">
                                🔄 Deep Analysis
                            </span>
                        )}
                    </div>
                )}

                {/* Technical Response */}
                <div className="markdown-body text-gray-200">
                    <ReactMarkdown
                        components={{
                            code: (props: any) => {
                                const { children, className, inline, ...rest } = props;
                                if (inline || !String(children).includes('\n')) {
                                    return <code className="bg-white/10 text-blue-300 px-1 py-0.5 rounded font-mono text-xs border border-white/5 mx-0.5" {...rest}>{children}</code>;
                                }
                                return <pre className="p-3 my-3 bg-black/60 rounded-xl border border-white/10 overflow-x-auto text-blue-200 font-mono text-xs shadow-inner"><code className={className} {...rest}>{children}</code></pre>;
                            },
                            h2: ({children}) => <h2 className="text-base font-semibold text-blue-400 mt-4 mb-2 border-b border-white/5 pb-1">{children}</h2>,
                            h3: ({children}) => <h3 className="text-sm font-semibold text-blue-300 mt-3 mb-1">{children}</h3>,
                        }}
                    >
                        {messageContent}
                    </ReactMarkdown>
                </div>

                {/* Insights Cards (only if they exist) */}
                {insights && insights.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-white/10">
                        <LearningInsightsCard insights={insights} language={language} onSendSystemMessage={onSendSystemMessage} />
                    </div>
                )}

                {/* Survey Feedback Section */}
                {(() => {
                    const runId = log.runId || log.meta?.runId;
                    if (!runId || log.type !== 'response') return null;
                    return (
                        <div className="mt-4 pt-3 border-t border-white/10 flex flex-col gap-2">
                            <div className="flex items-center justify-between text-[11px] text-gray-400">
                                <span>{language === 'es' ? '¿Cómo calificarías el desempeño de esta fase?' : 'How would you rate the performance of this phase?'}</span>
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
                                        await api.submitFeedback(runId, log.agent, 'good', comment);
                                    }}
                                    className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold transition flex items-center gap-1.5 ${
                                        rating === 'good'
                                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                                        : 'bg-white/5 border-white/10 hover:bg-white/10 text-gray-300'
                                    }`}
                                >
                                    👍 {language === 'es' ? 'Bueno' : 'Good'}
                                </button>
                                <button
                                    onClick={async () => {
                                        setRating('bad');
                                        setIsSubmitted(true);
                                        setShowCommentForm(true);
                                        await api.submitFeedback(runId, log.agent, 'bad', comment);
                                    }}
                                    className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold transition flex items-center gap-1.5 ${
                                        rating === 'bad'
                                        ? 'bg-rose-500/20 border-rose-500/50 text-rose-400'
                                        : 'bg-white/5 border-white/10 hover:bg-white/10 text-gray-300'
                                    }`}
                                >
                                    👎 {language === 'es' ? 'Malo' : 'Bad'}
                                </button>
                            </div>
                            {showCommentForm && (
                                <form onSubmit={async (e) => {
                                    e.preventDefault();
                                    if (!rating) return;
                                    await api.submitFeedback(runId, log.agent, rating, commentInput);
                                    setComment(commentInput);
                                    setCommentInput('');
                                    setShowCommentForm(false);
                                }} className="flex items-center gap-2 mt-1">
                                    <input
                                        type="text"
                                        placeholder={language === 'es' ? 'Comentario o sugerencia (opcional)' : 'Comment or suggestion (optional)'}
                                        value={commentInput}
                                        onChange={(e) => setCommentInput(e.target.value)}
                                        className="flex-1 px-3 py-1 bg-black/40 border border-white/10 rounded-lg text-[11px] text-gray-200 focus:outline-none focus:border-indigo-500 transition"
                                    />
                                    <button type="submit" className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg text-[11px] transition">
                                        {language === 'es' ? 'Enviar' : 'Send'}
                                    </button>
                                </form>
                            )}
                            {comment && !showCommentForm && (
                                <div className="mt-1 text-[11px] text-gray-400 bg-white/5 border border-white/5 rounded-lg p-2 font-medium italic flex justify-between items-center">
                                    <span>"{comment}"</span>
                                    <button 
                                        onClick={() => {
                                            setCommentInput(comment);
                                            setShowCommentForm(true);
                                        }} 
                                        className="text-[10px] text-indigo-400 hover:underline ml-2"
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
    );
}