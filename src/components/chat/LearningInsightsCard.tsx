import React from 'react';
import { api } from '../../services/api';

export default function LearningInsightsCard({ insights }: { insights: any[] }) {
    return (
        <div className="mt-6 pt-6 border-t border-amber-500/20">
            <h3 className="text-amber-400 font-bold flex items-center gap-2 mb-4 text-sm uppercase tracking-wider">
                <span>🎓</span> Learning Insights & Mejoras
            </h3>
            <div className="space-y-4">
                {insights.map((item, idx) => (
                    <div key={idx} className="bg-amber-500/5 p-4 rounded-xl border border-amber-500/10">
                        <h4 className="font-semibold text-gray-200 text-sm flex items-center gap-2">
                            <span className="text-amber-500">{idx + 1}.</span> {item.title}
                        </h4>
                        <p className="text-xs text-gray-400 mt-2 leading-relaxed">{item.description}</p>

                        {item.isImprovement && (
                            <button
                                onClick={() => api.sendMessage(`Tarea técnica: ${item.actionable || item.title}`, '/workspace/path')}
                                className="mt-3 bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg text-[10px] uppercase font-bold transition-all shadow-lg flex items-center gap-1"
                            >
                                ➔ {item.actionable || "Convertir en Tarea"}
                            </button>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}