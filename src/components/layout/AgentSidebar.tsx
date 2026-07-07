
interface Props {
    workspacePath: string;
    setWorkspacePath: (path: string) => void;
    isRunning: boolean;
    activeAgent: string | null;
    learningMode: boolean;
    onSetupWorkspace: () => void;
    t: any;
    recommendations?: any[];
    onSendSystemMessage?: (msg: string) => void;
    language: 'es' | 'en';
}

export default function AgentSidebar({
    workspacePath,
    setWorkspacePath,
    isRunning,
    activeAgent,
    learningMode,
    onSetupWorkspace,
    t,
    recommendations = [],
    onSendSystemMessage,
    language
}: Props) {
    return (
        <aside className="w-80 bg-gray-900/40 border border-white/5 rounded-2xl backdrop-blur-xl p-5 flex flex-col gap-4 shadow-2xl shadow-black/40 overflow-y-auto max-h-[calc(100vh-50px)]">
            <div className="border-b border-white/5 pb-4">
                <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400 mb-2">{t.workspaceTitle}</h2>
                <input
                    type="text"
                    value={workspacePath}
                    onChange={e => setWorkspacePath(e.target.value)}
                    disabled={isRunning}
                    className="w-full bg-black/20 border border-white/5 rounded-xl px-3 py-2 text-xs text-gray-300 placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition disabled:opacity-50 font-mono"
                    placeholder="/ruta/al/workspace..."
                />
                <button
                    onClick={onSetupWorkspace}
                    disabled={isRunning || !workspacePath}
                    className="mt-2.5 w-full bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-300 font-semibold text-xs py-2 rounded-xl transition disabled:opacity-50"
                >
                    {t.connectBtn}
                </button>
                <p className="text-[10px] text-gray-500 mt-2.5 leading-relaxed font-sans">
                    {t.workspaceDesc}
                </p>
            </div>

            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400">{t.agentStatusTitle}</h2>

            <div className="flex flex-col gap-2 pr-1">

                <div className="bg-white/5 border border-white/5 rounded-xl p-3.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-blue-400">AgentCoach</span>
                        <span className={`w-2 h-2 rounded-full ${activeAgent === 'AgentCoach' ? 'bg-blue-400 animate-ping' : 'bg-gray-600'}`}></span>
                    </div>
                    <p className="text-[11px] text-gray-400 leading-normal">{t.agentCoachDesc}</p>
                </div>

                <div className="bg-white/5 border border-white/5 rounded-xl p-3.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-orange-400">AgentGitFlowManager</span>
                        <span className={`w-2 h-2 rounded-full ${activeAgent === 'AgentGitFlowManager' ? 'bg-orange-400 animate-ping' : 'bg-gray-600'}`}></span>
                    </div>
                    <p className="text-[11px] text-gray-400 leading-normal">{t.agentGitFlowDesc}</p>
                </div>

                <div className="bg-white/5 border border-white/5 rounded-xl p-3.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-purple-400">AgentAnalyst</span>
                        <span className={`w-2 h-2 rounded-full ${activeAgent === 'AgentAnalyst' ? 'bg-purple-400 animate-ping' : 'bg-gray-600'}`}></span>
                    </div>
                    <p className="text-[11px] text-gray-400 leading-normal">{t.agentAnalystDesc}</p>
                </div>

                <div className="bg-white/5 border border-white/5 rounded-xl p-3.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-sky-400">AgentDeveloper</span>
                        <span className={`w-2 h-2 rounded-full ${activeAgent === 'AgentDeveloper' ? 'bg-sky-400 animate-ping' : 'bg-gray-600'}`}></span>
                    </div>
                    <p className="text-[11px] text-gray-400 leading-normal">{t.agentDevDesc}</p>
                </div>

                <div className="bg-white/5 border border-white/5 rounded-xl p-3.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-rose-400">AgentCodeReviewer</span>
                        <span className={`w-2 h-2 rounded-full ${activeAgent === 'AgentCodeReviewer' ? 'bg-rose-400 animate-ping' : 'bg-gray-600'}`}></span>
                    </div>
                    <p className="text-[11px] text-gray-400 leading-normal">{t.agentReviewerDesc}</p>
                </div>

                <div className="bg-white/5 border border-white/5 rounded-xl p-3.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-emerald-400">AgentValidator</span>
                        <span className={`w-2 h-2 rounded-full ${activeAgent === 'AgentValidator' ? 'bg-emerald-400 animate-ping' : 'bg-gray-600'}`}></span>
                    </div>
                    <p className="text-[11px] text-gray-400 leading-normal">{t.agentValidatorDesc}</p>
                </div>

                <div className="bg-white/5 border border-white/5 rounded-xl p-3.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-amber-400">AgentReleaseManager</span>
                        <span className={`w-2 h-2 rounded-full ${activeAgent === 'AgentReleaseManager' ? 'bg-amber-400 animate-ping' : 'bg-gray-600'}`}></span>
                    </div>
                    <p className="text-[11px] text-gray-400 leading-normal">{t.agentReleaseDesc}</p>
                </div>

                <div className={`border rounded-xl p-3.5 flex flex-col gap-1.5 transition ${learningMode ? 'bg-indigo-500/5 border-indigo-500/20' : 'bg-white/5 border-white/5 opacity-60'}`}>
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-indigo-400 flex items-center gap-1">
                            AgentSocrates {learningMode && <span className="text-[9px] bg-indigo-500/20 px-1.5 py-0.5 rounded text-indigo-300">ACTIVO</span>}
                        </span>
                        <span className={`w-2 h-2 rounded-full ${activeAgent === 'AgentSocrates' ? 'bg-indigo-400 animate-ping' : 'bg-gray-600'}`}></span>
                    </div>
                    <p className="text-[11px] text-gray-400 leading-normal">{t.agentSocratesDesc}</p>
                </div>

            </div>

            {/* WORKSPACE RECOMMENDATIONS INBOX */}
            <div className="border-t border-white/5 pt-4 flex flex-col gap-2.5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                    <span>📬</span> {language === 'es' ? 'Inbox de Recomendaciones' : 'Recommendations Inbox'}
                </h2>
                <div className="flex flex-col gap-2">
                    {(!recommendations || recommendations.length === 0) ? (
                        <p className="text-[11px] text-gray-500 leading-normal italic">
                            {language === 'es'
                                ? 'No hay recomendaciones activas. Inicia un análisis para detectar mejoras.'
                                : 'No active recommendations. Run a workspace analysis to detect improvements.'}
                        </p>
                    ) : (
                        recommendations.map((item, idx) => (
                            <div key={idx} className="bg-amber-500/5 border border-amber-500/10 rounded-xl p-3 flex flex-col gap-2 transition hover:bg-amber-500/10">
                                <div>
                                    <h4 className="text-[11px] font-semibold text-amber-400 flex items-center gap-1">
                                        <span>{idx + 1}.</span> {item.title}
                                    </h4>
                                    <p className="text-[10px] text-gray-400 mt-1 leading-normal line-clamp-3" title={item.description}>
                                        {item.description}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5">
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
                                        className="bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 px-2 py-1 rounded text-[9px] uppercase font-bold transition-all border border-amber-500/20"
                                        title={language === 'es' ? 'Saber más y aprender' : 'Learn More'}
                                    >
                                        🧠 {language === 'es' ? 'Aprender' : 'Learn'}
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
                                            className="bg-indigo-600/80 hover:bg-indigo-600 text-white px-2 py-1 rounded text-[9px] uppercase font-bold transition-all"
                                            title={language === 'es' ? 'Resolver / Aplicar' : 'Resolve / Apply'}
                                        >
                                            🛠️ {language === 'es' ? 'Resolver' : 'Resolve'}
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </aside>
    );
}