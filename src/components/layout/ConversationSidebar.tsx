import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import type { Phase } from '../../types';
import ConversationItem from './ConversationItem';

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
    currentSessionId: number | null;
    onSelectConversation: (sessionId: number, workspacePath: string, phase: Phase, learningMode: boolean) => void;
    onNewConversation: () => void;
    refreshTrigger: number;
    t: any;
}

export default function ConversationSidebar({
    language,
    activeWorkspacePath,
    currentSessionId,
    onSelectConversation,
    onNewConversation,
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
    }, [refreshTrigger, activeWorkspacePath, currentSessionId]);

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

            {/* Nuevo Ciclo / New Conversation Button */}
            <button
                onClick={onNewConversation}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 active:scale-[0.98]"
            >
                <span className="text-sm">+</span>
                {language === 'es' ? 'Nuevo Ciclo / Chat' : 'New Cycle / Chat'}
            </button>

            <div className="flex-1 flex flex-col gap-2 overflow-y-auto max-h-[calc(100vh-270px)] pr-1 custom-scrollbar">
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
                        const isActive = currentSessionId !== null 
                            ? session.id === currentSessionId 
                            : session.workspace_path === activeWorkspacePath;
                        return (
                            <ConversationItem
                                key={session.id}
                                session={session}
                                isActive={isActive}
                                language={language}
                                onSelect={onSelectConversation}
                                t={t}
                            />
                        );
                    })
                )}
            </div>
        </aside>
    );
}
