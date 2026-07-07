import React, { useState } from 'react';
import { api } from '../../services/api';

export default function LearningInsightsCard({ insights }: { insights: any[] }) {
    return (
        <div className="my-6 p-5 border border-amber-500/30 bg-amber-500/5 rounded-2xl animate-fade-in">
            <h3 className="text-amber-400 font-bold flex items-center gap-2 mb-4">
                <span>🎓</span> Learning Insights & Mejoras
            </h3>
            <div className="space-y-3">
                {insights.map((item, idx) => (
                    // Pasamos el índice correctamente aquí
                    <InsightItem key={idx} index={idx} item={item} />
                ))}
            </div>
        </div>
    );
}

function InsightItem({ index, item }: { index: number, item: any }) {
    const [expanded, setExpanded] = useState(false);

    const handleCreateTask = () => {
        // Dispara la tarea hacia el backend usando el servicio api
        api.sendMessage(`Genera una tarea técnica basada en este insight: ${item.title}. Detalle: ${item.description}`, '/workspace/path');
    };

    return (
        <div className="border-b border-amber-500/10 pb-3">
            <button
                onClick={() => setExpanded(!expanded)}
                className="w-full text-left font-semibold text-gray-200 text-sm hover:text-amber-300 transition-colors"
            >
                {index + 1}. {item.title}
            </button>

            {expanded && (
                <div className="mt-2 text-xs text-gray-400 pl-4 space-y-2 animate-fade-in">
                    <p className="leading-relaxed">{item.description}</p>
                    <button
                        onClick={handleCreateTask}
                        className="mt-2 bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1 rounded text-[10px] uppercase font-bold transition-all shadow-lg"
                    >
                        ➔ Convertir en Tarea
                    </button>
                </div>
            )}
        </div>
    );
}