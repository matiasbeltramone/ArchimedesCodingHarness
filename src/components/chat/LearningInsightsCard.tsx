import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';

interface WellLitPath {
    id?: number;
    title: string;
    description: string;
    category: string;
    pattern: string;
    example: string;
    tags: string[];
}

interface InsightItem {
    title: string;
    description: string;
    isImprovement?: boolean;
    actionable?: string;
    // Extended fields for well-lit path alignment
    file?: string;         // e.g. "src/components/Chat.tsx"
    folder?: string;       // e.g. "src/components"
    section?: string;      // e.g. "useEffect hook"
    severity?: 'high' | 'medium' | 'low';
    wellLitRef?: string;   // title of matched well-lit path
    category?: string;     // maps to well-lit path category
}

interface InsightGroup {
    key: string;            // folder or file path
    label: string;          // display label
    icon: string;
    items: InsightItem[];
    isExpanded: boolean;
}

interface Props {
    insights: InsightItem[];
    language: string;
    onSendSystemMessage?: (msg: string) => void;
}

const SEVERITY_CONFIG: Record<string, { label: string; labelEs: string; bg: string; border: string; text: string; dot: string }> = {
    high:   { label: 'High Priority',   labelEs: 'Alta Prioridad',   bg: 'bg-rose-500/10',    border: 'border-rose-500/20',    text: 'text-rose-400',    dot: 'bg-rose-400' },
    medium: { label: 'Medium Priority', labelEs: 'Media Prioridad',  bg: 'bg-amber-500/10',   border: 'border-amber-500/20',   text: 'text-amber-400',   dot: 'bg-amber-400' },
    low:    { label: 'Low Priority',    labelEs: 'Baja Prioridad',   bg: 'bg-indigo-500/10',  border: 'border-indigo-500/20',  text: 'text-indigo-400',  dot: 'bg-indigo-400' },
};

const CATEGORY_ICONS: Record<string, string> = {
    general: '🔆', frontend: '🖥️', backend: '⚙️', architecture: '🏛️',
    security: '🔒', testing: '🧪', devops: '🚀', performance: '⚡',
};

function getFileIcon(file?: string, folder?: string): string {
    const path = (file || folder || '').toLowerCase();
    if (path.endsWith('.tsx') || path.endsWith('.jsx')) return '⚛️';
    if (path.endsWith('.ts') || path.endsWith('.js')) return '📜';
    if (path.endsWith('.css') || path.endsWith('.scss')) return '🎨';
    if (path.includes('backend') || path.includes('server') || path.includes('api')) return '⚙️';
    if (path.includes('test') || path.includes('spec')) return '🧪';
    if (path.includes('component')) return '🧩';
    if (path.includes('service')) return '🔌';
    return '📁';
}

// Group insights by folder > file > section
function groupInsights(insights: InsightItem[]): InsightGroup[] {
    const map: Record<string, InsightGroup> = {};

    insights.forEach(item => {
        // Determine group key
        let key = 'General';
        let label = 'General';
        let icon = '🔆';

        if (item.file) {
            key = item.file;
            label = item.file;
            icon = getFileIcon(item.file);
        } else if (item.folder) {
            key = item.folder;
            label = item.folder;
            icon = getFileIcon(undefined, item.folder);
        } else if (item.category) {
            key = item.category;
            label = item.category.charAt(0).toUpperCase() + item.category.slice(1);
            icon = CATEGORY_ICONS[item.category] || '🔆';
        }

        if (!map[key]) {
            map[key] = { key, label, icon, items: [], isExpanded: true };
        }
        map[key].items.push(item);
    });

    return Object.values(map);
}

export default function LearningInsightsCard({ insights, language, onSendSystemMessage }: Props) {
    const [wellLitPaths, setWellLitPaths] = useState<WellLitPath[]>([]);
    const [groups, setGroups] = useState<InsightGroup[]>([]);
    const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
    const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});

    // Fetch well-lit paths for reference display
    useEffect(() => {
        api.fetchWellLitPaths().then(setWellLitPaths).catch(() => {});
    }, []);

    // Build groups whenever insights change
    useEffect(() => {
        const g = groupInsights(insights);
        setGroups(g);
        // Auto-expand all groups
        const init: Record<string, boolean> = {};
        g.forEach(gr => { init[gr.key] = true; });
        setExpandedGroups(init);
    }, [insights]);

    const toggleGroup = (key: string) => {
        setExpandedGroups(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const toggleItem = (key: string) => {
        setExpandedItems(prev => ({ ...prev, [key]: !prev[key] }));
    };

    // Find matching well-lit path for an insight
    const findMatchingPath = (item: InsightItem): WellLitPath | undefined => {
        if (!item.wellLitRef) return undefined;
        return wellLitPaths.find(p => p.title === item.wellLitRef);
    };

    const totalCount = insights.length;
    const highCount = insights.filter(i => i.severity === 'high').length;
    const medCount = insights.filter(i => i.severity === 'medium').length;

    if (insights.length === 0) return null;

    return (
        <div className="mt-6 pt-6 border-t border-amber-500/20">
            {/* Header */}
            <div className="flex items-start justify-between mb-4 gap-4">
                <div>
                    <h3 className="text-amber-400 font-bold flex items-center gap-2 text-sm uppercase tracking-wider">
                        <span>🎓</span>
                        {language === 'es' ? 'Learning Insights & Mejoras' : 'Learning Insights & Improvements'}
                    </h3>
                    <p className="text-[11px] text-amber-200/60 mt-1">
                        {language === 'es'
                            ? `${totalCount} oportunidad${totalCount !== 1 ? 'es' : ''} de mejora encontrada${totalCount !== 1 ? 's' : ''}`
                            : `${totalCount} improvement opportunit${totalCount !== 1 ? 'ies' : 'y'} found`}
                    </p>
                </div>
                {/* Summary badges */}
                <div className="flex items-center gap-2 flex-shrink-0">
                    {highCount > 0 && (
                        <span className="flex items-center gap-1 px-2 py-0.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[10px] font-bold rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse"></span>
                            {highCount} {language === 'es' ? 'Alta' : 'High'}
                        </span>
                    )}
                    {medCount > 0 && (
                        <span className="flex items-center gap-1 px-2 py-0.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-bold rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                            {medCount} {language === 'es' ? 'Media' : 'Med'}
                        </span>
                    )}
                </div>
            </div>

            {/* Grouped Content */}
            <div className="space-y-3">
                {groups.map(group => (
                    <div key={group.key} className="bg-amber-500/[0.04] border border-amber-500/15 rounded-2xl overflow-hidden">
                        {/* Group Header — collapsible */}
                        <button
                            onClick={() => toggleGroup(group.key)}
                            className="w-full flex items-center justify-between p-3.5 hover:bg-amber-500/5 transition text-left"
                        >
                            <div className="flex items-center gap-2.5">
                                <span className="text-base">{group.icon}</span>
                                <div>
                                    <span className="text-xs font-bold text-gray-200">{group.label}</span>
                                    <span className="ml-2 text-[10px] text-amber-400/70">
                                        {group.items.length} {group.items.length === 1
                                            ? (language === 'es' ? 'mejora' : 'improvement')
                                            : (language === 'es' ? 'mejoras' : 'improvements')}
                                    </span>
                                </div>
                            </div>
                            <span className="text-gray-400 text-xs">{expandedGroups[group.key] ? '▼' : '▶'}</span>
                        </button>

                        {/* Group Items */}
                        {expandedGroups[group.key] && (
                            <div className="border-t border-amber-500/10 divide-y divide-amber-500/[0.08]">
                                {group.items.map((item, idx) => {
                                    const itemKey = `${group.key}-${idx}`;
                                    const sev = item.severity || 'low';
                                    const sevConfig = SEVERITY_CONFIG[sev];
                                    const isItemExpanded = expandedItems[itemKey];
                                    const matchedPath = findMatchingPath(item);

                                    return (
                                        <div key={itemKey} className="p-4">
                                            {/* Item header row */}
                                            <div className="flex items-start gap-3">
                                                {/* Severity dot */}
                                                <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${sevConfig.dot}`}></div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-start justify-between gap-2 flex-wrap">
                                                        <h4 className="font-semibold text-gray-200 text-sm flex-1">
                                                            {item.section && (
                                                                <span className="text-[10px] text-gray-500 font-normal block mb-0.5">
                                                                    {item.section}
                                                                </span>
                                                            )}
                                                            {item.title}
                                                        </h4>
                                                        {/* Severity badge */}
                                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border flex-shrink-0 ${sevConfig.bg} ${sevConfig.border} ${sevConfig.text}`}>
                                                            {language === 'es' ? sevConfig.labelEs : sevConfig.label}
                                                        </span>
                                                    </div>

                                                    {/* Description */}
                                                    <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">{item.description}</p>

                                                    {/* Well-Lit Path reference chip */}
                                                    {item.wellLitRef && (
                                                        <div className="mt-2 flex items-center gap-1.5">
                                                            <span className="text-[9px] text-gray-500">
                                                                {language === 'es' ? 'Referencia:' : 'Reference:'}
                                                            </span>
                                                            <span className="px-1.5 py-0.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-medium rounded flex items-center gap-1">
                                                                🔆 {item.wellLitRef}
                                                            </span>
                                                        </div>
                                                    )}

                                                    {/* Expand/collapse for pattern+example */}
                                                    {matchedPath && (matchedPath.pattern || matchedPath.example) && (
                                                        <button
                                                            onClick={() => toggleItem(itemKey)}
                                                            className="mt-2 text-[10px] font-bold text-amber-500/70 hover:text-amber-400 flex items-center gap-1 transition"
                                                        >
                                                            {isItemExpanded
                                                                ? (language === 'es' ? '▲ Ocultar guía' : '▲ Hide guide')
                                                                : (language === 'es' ? '▼ Ver guía de implementación' : '▼ View implementation guide')}
                                                        </button>
                                                    )}

                                                    {/* Expanded: pattern + example from Well-Lit Path */}
                                                    {isItemExpanded && matchedPath && (
                                                        <div className="mt-3 flex flex-col gap-2">
                                                            {matchedPath.pattern && (
                                                                <div className="bg-black/30 border border-white/5 rounded-xl p-3">
                                                                    <span className="text-[9px] text-amber-400 font-bold uppercase tracking-wider block mb-1.5">
                                                                        {language === 'es' ? 'Patrón a corregir' : 'Pattern to fix'}
                                                                    </span>
                                                                    <pre className="text-[10px] text-gray-300 font-mono whitespace-pre-wrap leading-relaxed">{matchedPath.pattern}</pre>
                                                                </div>
                                                            )}
                                                            {matchedPath.example && (
                                                                <div className="bg-emerald-950/30 border border-emerald-500/10 rounded-xl p-3">
                                                                    <span className="text-[9px] text-emerald-400 font-bold uppercase tracking-wider block mb-1.5">
                                                                        {language === 'es' ? 'Implementación recomendada' : 'Recommended implementation'}
                                                                    </span>
                                                                    <pre className="text-[10px] text-gray-300 font-mono whitespace-pre-wrap leading-relaxed">{matchedPath.example}</pre>
                                                                </div>
                                                            )}
                                                            {matchedPath.tags.length > 0 && (
                                                                <div className="flex flex-wrap gap-1">
                                                                    {matchedPath.tags.map(tag => (
                                                                        <span key={tag} className="px-1.5 py-0.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-[10px] rounded font-medium">#{tag}</span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}

                                                    {/* Action buttons */}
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
                                                            className="bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 px-3 py-1.5 rounded-lg text-[10px] uppercase font-bold transition-all shadow-sm flex items-center gap-1 border border-amber-500/20"
                                                        >
                                                            🧠 {language === 'es' ? 'Saber más' : 'Learn More'}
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
                                                                className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg text-[10px] uppercase font-bold transition-all shadow-sm flex items-center gap-1"
                                                            >
                                                                ➔ {item.actionable || (language === 'es' ? 'Convertir en Tarea' : 'Convert to Task')}
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {/* Footer: Well-Lit Paths count */}
            {wellLitPaths.length > 0 && (
                <div className="mt-4 flex items-center gap-2 text-[10px] text-gray-500">
                    <span>🔆</span>
                    <span>
                        {language === 'es'
                            ? `Comparado con ${wellLitPaths.length} rutas bien iluminadas del sistema`
                            : `Compared against ${wellLitPaths.length} well-lit paths in the system`}
                    </span>
                </div>
            )}
        </div>
    );
}