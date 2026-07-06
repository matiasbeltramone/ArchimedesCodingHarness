import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import type { Phase } from '../../types';

interface Session {
    id: number;
    user_id: number;
    workspace_path: string;
    current_phase: string;
    learning_mode: boolean;
    updated_at: string;
}

interface Props {
    language: 'es' | 'en';
    activeWorkspacePath: string;
    onSelectConversation: (sessionId: number, workspacePath: string, phase: Phase, learningMode: boolean) => void;
    refreshTrigger: number;
    t: any;
}

export default function ConversationSidebar({
    language,
    activeWorkspacePath,
    onSelectConversation,
    refreshTrigger,
    t
}: Props) {
    const [sessions, setSessions] = useState<Session[]>([]);
    const [loading, setLoading] = useState(true);

    const loadSessions = async () => {
        try {
            const data = await api.fetchUserSessions();
            setSessions(data);
        } catch (err) {
            console.error('Error fetching user sessions:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadSessions();
    }, [refreshTrigger, activeWorkspacePath]);

    const getFolderFromPath = (fullPath: string) => {
        if (!fullPath) return 'Workspace';
        const parts = fullPath.split(/[/\\]/);
        return parts[parts.length - 1] || fullPath;
    };

    const formatDate = (dateStr: string) => {
        try {
            const date = new Date(dateStr);
            return date.toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch {
            return dateStr;
        }
    };

    const getPhaseLabel = (phase: string) => {
        const key = `${phase.toLowerCase()}Phase`;
        return t[key] || phase;
    };

    return (
        <aside className="w-64 bg-gray-900/40 border border-white/5 rounded-2xl backdrop-blur-xl p-4 flex flex-col gap-4 shadow-2xl shadow-black/40">
            <div className="border-b border-white/5 pb-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400 flex items-center gap-2">
                    <span>💬</span> {language === 'es' ? 'Conversaciones' : 'Conversations'}
                </h2>
                <p className="text-[10px] text-gray-500 mt-1 leading-relaxed">
                    {language === 'es' 
                        ? 'Tus sesiones y espacios de trabajo activos.' 
                        : 'Your active workspace sessions.'}
                </p>
            </div>

            <div className="flex-1 flex flex-col gap-2 overflow-y-auto max-h-[calc(100vh-220px)] pr-1 custom-scrollbar">
                {loading ? (
                    <div className="flex items-center justify-center py-8 text-xs text-gray-500">
                        <span className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mr-2"></span>
                        {language === 'es' ? 'Cargando...' : 'Loading...'}
                    </div>
                ) : sessions.length === 0 ? (
                    <div className="text-center py-8 text-xs text-gray-500 italic">
                        {language === 'es' ? 'No hay conversaciones' : 'No conversations yet'}
                    </div>
                ) : (
                    sessions.map((session) => {
                        const isActive = session.workspace_path === activeWorkspacePath;
                        return (
                            <button
                                key={session.id}
                                onClick={() => onSelectConversation(session.id, session.workspace_path, session.current_phase as Phase, session.learning_mode)}
                                className={`w-full text-left p-3 rounded-xl border transition flex flex-col gap-1.5 ${
                                    isActive
                                        ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-200'
                                        : 'bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/10 text-gray-400'
                                }`}
                            >
                                <div className="flex items-center justify-between w-full">
                                    <span className={`text-xs font-bold truncate max-w-[140px] ${isActive ? 'text-indigo-300' : 'text-gray-200'}`}>
                                        📁 {getFolderFromPath(session.workspace_path)}
                                    </span>
                                    <span className="text-[9px] text-gray-500 font-medium">
                                        {formatDate(session.updated_at)}
                                    </span>
                                </div>
                                <div className="text-[10px] truncate w-full text-gray-500 font-mono text-left">
                                    {session.workspace_path}
                                </div>
                                <div className="flex items-center justify-between mt-1 text-[9px]">
                                    <span className={`px-1.5 py-0.5 rounded font-semibold ${
                                        isActive ? 'bg-indigo-500/20 text-indigo-300' : 'bg-gray-800 text-gray-400'
                                    }`}>
                                        {getPhaseLabel(session.current_phase)}
                                    </span>
                                    {session.learning_mode && (
                                        <span className="text-indigo-400 font-bold">🎓 Socrates</span>
                                    )}
                                </div>
                            </button>
                        );
                    })
                )}
            </div>
        </aside>
    );
}
