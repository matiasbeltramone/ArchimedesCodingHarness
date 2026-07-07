import React from 'react';

interface Props {
    insights: any[];
    language: string;
    onSendSystemMessage?: (msg: string) => void;
}

export default function LearningInsightsCard({ insights, language, onSendSystemMessage }: Props) {
    return (
        <div className="mt-6 pt-6 border-t border-amber-500/20">
            <h3 className="text-amber-400 font-bold flex items-center gap-2 mb-4 text-sm uppercase tracking-wider">
                <span>🎓</span> {language === 'es' ? 'Learning Insights & Mejoras' : 'Learning Insights & Improvements'}
            </h3>
            <div className="space-y-4">
                {insights.map((item, idx) => (
                    <div key={idx} className="bg-amber-500/5 p-4 rounded-xl border border-amber-500/10">
                        <h4 className="font-semibold text-gray-200 text-sm flex items-center gap-2">
                            <span className="text-amber-500">{idx + 1}.</span> {item.title}
                        </h4>
                        <p className="text-xs text-gray-400 mt-2 leading-relaxed">{item.description}</p>

                        <div className="flex items-center gap-2 mt-3 flex-wrap">
                            <button
                                onClick={() => {
                                    if (onSendSystemMessage) {
                                        onSendSystemMessage(
                                            language === 'es'
                                                ? `Explícame más sobre la propuesta: "${item.title}". ${item.description}`
                                                : `Explain more about the proposal: "${item.title}". ${item.description}`
                                        );
                                    }
                                }}
                                className="bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 px-3 py-1.5 rounded-lg text-[10px] uppercase font-bold transition-all shadow-lg flex items-center gap-1 border border-amber-500/20"
                            >
                                🧠 {language === 'es' ? "Saber más y aprender" : "Learn More"}
                            </button>

                            {item.isImprovement && (
                                <button
                                    onClick={() => {
                                        if (onSendSystemMessage) {
                                            onSendSystemMessage(
                                                language === 'es'
                                                    ? `Tarea técnica: ${item.actionable || item.title}`
                                                    : `Technical task: ${item.actionable || item.title}`
                                            );
                                        }
                                    }}
                                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg text-[10px] uppercase font-bold transition-all shadow-lg flex items-center gap-1"
                                >
                                    ➔ {item.actionable || (language === 'es' ? "Convertir en Tarea" : "Convert to Task")}
                                </button>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}