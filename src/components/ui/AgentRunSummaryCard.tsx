import React, { useState } from 'react';

interface Props {
    summary: any;
    t: any;
    language: string;
}

export default function AgentRunSummaryCard({ summary, t, language }: Props) {
    const [isOpen, setIsOpen] = useState(true);
    const [openSubGroups, setOpenSubGroups] = useState<Record<string, boolean>>({});

    const durationSec = (summary.durationMs / 1000).toFixed(1);
    const workedText = language === 'es'
        ? `Trabajó durante ${durationSec}s`
        : `Worked for ${durationSec}s`;

    const toggleSubGroup = (key: string) => {
        setOpenSubGroups(prev => ({ ...prev, [key]: !prev[key] }));
    };

    // Group adjacent activities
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
        <div className="self-center w-full max-w-xl bg-gray-950/40 border border-white/5 rounded-2xl overflow-hidden shadow-xl my-2 backdrop-blur-md animate-fade-in">
            {/* Header */}
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between px-4 py-3 bg-white/5 hover:bg-white/10 transition text-left text-xs font-semibold text-gray-300 focus:outline-none"
            >
                <div className="flex items-center gap-2">
                    <span className="text-indigo-400">🤖</span>
                    <span>{summary.agentName}</span>
                    <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full font-normal">
                        {workedText}
                    </span>
                </div>
                <span className="text-gray-500 text-[10px]">
                    {isOpen ? '▲' : '▼'}
                </span>
            </button>

            {/* Body */}
            {isOpen && (
                <div className="p-4 flex flex-col gap-2.5 bg-black/20 border-t border-white/5">
                    {groupedActivities.map((act: any, idx: number) => {
                        // 1. Exploration Group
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

                            // Calculate unique folders
                            const folders = new Set<string>();
                            files.forEach(f => {
                                const parts = f.split('/');
                                parts.pop(); // Remove filename
                                let current = '';
                                parts.forEach(p => {
                                    if (p) {
                                        current = current ? `${current}/${p}` : p;
                                        folders.add(current);
                                    }
                                });
                            });

                            const filesCount = files.size;
                            const foldersCount = folders.size;

                            // Translate summary label
                            let label = '';
                            if (language === 'es') {
                                label = `Exploró ${filesCount} archivo${filesCount !== 1 ? 's' : ''}`;
                                if (foldersCount > 0) label += `, ${foldersCount} carpeta${foldersCount !== 1 ? 's' : ''}`;
                                if (searchCount > 0) label += `, ${searchCount} búsqueda${searchCount !== 1 ? 's' : ''}`;
                            } else {
                                label = `Explored ${filesCount} file${filesCount !== 1 ? 's' : ''}`;
                                if (foldersCount > 0) label += `, ${foldersCount} folder${foldersCount !== 1 ? 's' : ''}`;
                                if (searchCount > 0) label += `, ${searchCount} search${searchCount !== 1 ? 's' : ''}`;
                            }

                            return (
                                <div key={idx} className="flex flex-col ml-2 border-l border-white/5 pl-2">
                                    <button
                                        type="button"
                                        onClick={() => toggleSubGroup(subGroupKey)}
                                        className="flex items-center gap-2 text-[11px] text-gray-400 hover:text-gray-300 transition focus:outline-none text-left"
                                    >
                                        <span className="text-sky-400 text-xs">📂</span>
                                        <span>{label}</span>
                                        <span className="text-[9px] text-gray-500">{isSubOpen ? '▼' : '▶'}</span>
                                    </button>

                                    {isSubOpen && (
                                        <div className="flex flex-col gap-1.5 mt-2 pl-4 border-l border-sky-500/10">
                                            {act.items.map((item: any, itemIdx: number) => {
                                                if (item.meta?.isSearch) {
                                                    return (
                                                        <div key={itemIdx} className="text-[10px] text-gray-500 font-mono">
                                                            🔍 {language === 'es' ? 'Buscó:' : 'Searched:'} <code className="text-indigo-300 bg-indigo-500/5 px-1 py-0.5 rounded">{item.meta.query}</code>
                                                        </div>
                                                    );
                                                }
                                                const base = item.meta?.filename.split('/').pop() || item.meta?.filename;
                                                const rangeStr = (item.meta?.start !== undefined && item.meta?.end !== undefined)
                                                    ? `#L${item.meta.start}-${item.meta.end}`
                                                    : '';
                                                return (
                                                    <div key={itemIdx} className="text-[10px] text-gray-400 font-mono">
                                                        ⚛️ {language === 'es' ? 'Analizó' : 'Analyzed'} <code className="text-indigo-300 bg-indigo-500/5 px-1 py-0.5 rounded">{base}</code> <span className="text-gray-500 text-[9px]">{rangeStr}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        }

                        // 2. Thoughts
                        if (act.type === 'thought') {
                            const isReasoning = !!act.meta?.reasoning;
                            const subGroupKey = `thought_${idx}`;
                            const isSubOpen = !!openSubGroups[subGroupKey];

                            if (isReasoning) {
                                return (
                                    <div key={idx} className="flex flex-col ml-2 border-l border-white/5 pl-2">
                                        <button
                                            type="button"
                                            onClick={() => toggleSubGroup(subGroupKey)}
                                            className="flex items-center gap-2 text-[11px] text-gray-400 hover:text-gray-300 transition focus:outline-none text-left"
                                        >
                                            <span className="text-amber-400 text-xs">⚡</span>
                                            <span>{language === 'es' ? 'Pensamiento' : 'Thought'}</span>
                                            <span className="text-[9px] text-gray-500">{isSubOpen ? '▼' : '▶'}</span>
                                        </button>
                                        {isSubOpen && (
                                            <div className="mt-1.5 p-2 bg-black/35 rounded border border-white/5 font-mono text-[10px] text-indigo-200 whitespace-pre-wrap leading-relaxed">
                                                {act.meta.reasoning}
                                            </div>
                                        )}
                                    </div>
                                );
                            }

                            const sec = (act.meta?.durationMs / 1000).toFixed(1);
                            return (
                                <div key={idx} className="flex items-center gap-2 text-[11px] text-gray-400 ml-2">
                                    <span className="text-amber-400 text-xs">⚡</span>
                                    <span>{language === 'es' ? `Pensó durante ${sec}s` : `Thought for ${sec}s`}</span>
                                </div>
                            );
                        }

                        // 3. Edits
                        if (act.type === 'edit') {
                            const base = act.meta?.filename.split('/').pop() || act.meta?.filename;
                            const ext = act.meta?.ext || 'TS';
                            let extBg = 'bg-blue-500/10 text-blue-300 border-blue-500/20';
                            if (['PY'].includes(ext)) extBg = 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20';
                            if (['JSON'].includes(ext)) extBg = 'bg-amber-500/10 text-amber-300 border-amber-500/20';
                            if (['MD', 'TXT'].includes(ext)) extBg = 'bg-gray-500/10 text-gray-300 border-gray-500/20';

                            return (
                                <div key={idx} className="flex items-center gap-2 text-[11px] text-gray-300 ml-2">
                                    <span className="text-emerald-400 text-xs">✏️</span>
                                    <span>{language === 'es' ? 'Editó' : 'Edited'}</span>
                                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${extBg}`}>{ext}</span>
                                    <code className="text-gray-200 font-mono font-semibold">{base}</code>
                                    <span className="text-emerald-400 font-mono font-bold">+{act.meta?.added}</span>
                                    <span className="text-red-400 font-mono font-bold">-{act.meta?.deleted}</span>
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