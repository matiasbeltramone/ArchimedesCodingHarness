import { useState } from 'react';

interface Props {
    summary: any;
    language: string;
}

export default function AgentRunSummaryCard({ summary, language }: Props) {
    const [isOpen, setIsOpen] = useState(false); // Por defecto colapsado para mantener la UI limpia
    const [openSubGroups, setOpenSubGroups] = useState<Record<string, boolean>>({});

    const durationSec = (summary.durationMs / 1000).toFixed(1);
    const workedText = language === 'es'
        ? `Trabajó durante ${durationSec}s`
        : `Worked for ${durationSec}s`;

    const toggleSubGroup = (key: string) => {
        setOpenSubGroups(prev => ({ ...prev, [key]: !prev[key] }));
    };

    // Agrupación de actividades adyacentes
    const groupedActivities: any[] = [];
    let currentExplorationGroup: any[] = [];

    if (summary.activities) {
        summary.activities.forEach((act: any) => {
            if (act.type === 'explore') {
                currentExplorationGroup.push(act);
            } else {
                if (currentExplorationGroup.length > 0) {
                    groupedActivities.push({
                        type: 'exploration_group',
                        items: currentExplorationGroup
                    });
                    currentExplorationGroup = [];
                }
                groupedActivities.push(act);
            }
        });
        if (currentExplorationGroup.length > 0) {
            groupedActivities.push({
                type: 'exploration_group',
                items: currentExplorationGroup
            });
        }
    }

    return (
        <div className="self-start w-full max-w-[85%] bg-[#0d1117] border border-white/10 rounded-2xl overflow-hidden shadow-xl my-2 animate-fade-in">
            {/* Cabecera del Resumen */}
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between px-5 py-3 bg-white/5 hover:bg-white/10 transition text-left text-xs font-semibold text-gray-300 focus:outline-none"
            >
                <div className="flex items-center gap-2">
                    <span className="text-indigo-400 text-sm">🤖</span>
                    <span className="text-gray-200">{summary.agentName}</span>
                    <span className="text-[10px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full font-normal">
                        {workedText}
                    </span>
                </div>
                <span className="text-gray-500 text-[10px]">
                    {isOpen ? '▲ Ocultar detalles' : '▼ Ver acciones'}
                </span>
            </button>

            {/* Cuerpo del Resumen (Desplegable) */}
            {isOpen && (
                <div className="p-4 flex flex-col gap-3 bg-black/40 border-t border-white/5">
                    {groupedActivities.map((act: any, idx: number) => {
                        // 1. Grupo de Exploración (Lecturas y Búsquedas)
                        if (act.type === 'exploration_group') {
                            const subGroupKey = `explore_${idx}`;
                            const isSubOpen = !!openSubGroups[subGroupKey];

                            const files = new Set<string>();
                            let searchCount = 0;
                            act.items.forEach((item: any) => {
                                if (item.meta?.isSearch) {
                                    searchCount++;
                                } else if (item.meta?.filename) {
                                    files.add(item.meta.filename);
                                }
                            });

                            const filesCount = files.size;
                            let label = '';
                            if (language === 'es') {
                                label = `Exploró ${filesCount} archivo${filesCount !== 1 ? 's' : ''}`;
                                if (searchCount > 0) label += ` y realizó ${searchCount} búsqueda${searchCount !== 1 ? 's' : ''}`;
                            } else {
                                label = `Explored ${filesCount} file${filesCount !== 1 ? 's' : ''}`;
                                if (searchCount > 0) label += ` and made ${searchCount} search${searchCount !== 1 ? 'es' : ''}`;
                            }

                            return (
                                <div key={idx} className="flex flex-col ml-2 border-l border-white/10 pl-3">
                                    <button
                                        type="button"
                                        onClick={() => toggleSubGroup(subGroupKey)}
                                        className="flex items-center gap-2 text-[11px] text-gray-400 hover:text-gray-300 transition focus:outline-none text-left"
                                    >
                                        <span className="text-sky-500/70 text-xs">📂</span>
                                        <span className="font-mono">{label}</span>
                                        <span className="text-[9px] text-gray-500">{isSubOpen ? '▼' : '▶'}</span>
                                    </button>

                                    {isSubOpen && (
                                        <div className="flex flex-col gap-1.5 mt-2 pl-4 border-l border-sky-500/20">
                                            {act.items.map((item: any, itemIdx: number) => {
                                                if (item.meta?.isSearch) {
                                                    return (
                                                        <div key={itemIdx} className="text-[11px] text-gray-400 font-mono">
                                                            🔍 {language === 'es' ? 'Buscó:' : 'Searched:'} <code className="text-indigo-300 bg-indigo-500/10 px-1.5 py-0.5 rounded ml-1">{item.meta.query}</code>
                                                        </div>
                                                    );
                                                }
                                                const base = item.meta?.filename.split('/').pop() || item.meta?.filename;
                                                const rangeStr = (item.meta?.start !== undefined && item.meta?.end !== undefined)
                                                    ? `#L${item.meta.start}-${item.meta.end}`
                                                    : '';
                                                return (
                                                    <div key={itemIdx} className="text-[11px] text-gray-400 font-mono">
                                                        ⚛️ {language === 'es' ? 'Analizó' : 'Analyzed'} <code className="text-indigo-300 ml-1">{base}</code><span className="text-gray-500 font-bold ml-1">{rangeStr}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        }

                        // 2. Pensamientos (Reasoning / Thought Time)
                        if (act.type === 'thought') {
                            const isReasoning = !!act.meta?.reasoning;
                            const subGroupKey = `thought_${idx}`;
                            const isSubOpen = !!openSubGroups[subGroupKey];

                            if (isReasoning) {
                                return (
                                    <div key={idx} className="flex flex-col ml-2 border-l border-white/10 pl-3">
                                        <button
                                            type="button"
                                            onClick={() => toggleSubGroup(subGroupKey)}
                                            className="flex items-center gap-2 text-[11px] text-gray-400 hover:text-gray-300 transition focus:outline-none text-left"
                                        >
                                            <span className="text-amber-500/70 text-xs">⚡</span>
                                            <span className="font-mono">{language === 'es' ? 'Razonamiento' : 'Reasoning'}</span>
                                            <span className="text-[9px] text-gray-500">{isSubOpen ? '▼' : '▶'}</span>
                                        </button>
                                        {isSubOpen && (
                                            <div className="mt-2 p-3 bg-black/40 rounded-lg border border-white/5 font-mono text-[11px] text-indigo-200/80 whitespace-pre-wrap leading-relaxed shadow-inner">
                                                {act.meta.reasoning}
                                            </div>
                                        )}
                                    </div>
                                );
                            }

                            const sec = (act.meta?.durationMs / 1000).toFixed(1);
                            return (
                                <div key={idx} className="flex items-center gap-2 text-[11px] text-gray-400 ml-2 font-mono">
                                    <span className="text-amber-500/70 text-xs">⚡</span>
                                    <span>{language === 'es' ? `Pensó durante ${sec}s` : `Thought for ${sec}s`}</span>
                                </div>
                            );
                        }

                        // 3. Ediciones de Código (Edits)
                        if (act.type === 'edit') {
                            const base = act.meta?.filename.split('/').pop() || act.meta?.filename;
                            const ext = act.meta?.ext || 'TS';

                            return (
                                <div key={idx} className="flex items-center gap-2 text-[11px] text-gray-300 ml-2 font-mono">
                                    <span className="text-emerald-500/70 text-xs">✏️</span>
                                    <span className="text-gray-400">{language === 'es' ? 'Editó' : 'Edited'}</span>
                                    <span className="text-blue-400 font-bold text-[10px] uppercase ml-1">{ext}</span>
                                    <code className="text-gray-200 font-semibold">{base}</code>
                                    <span className="text-emerald-400 font-bold ml-1">+{act.meta?.added}</span>
                                    <span className="text-rose-400 font-bold">-{act.meta?.deleted}</span>
                                </div>
                            );
                        }

                        return null;
                    })}
                </div>
            )}
        </div>
    );
}