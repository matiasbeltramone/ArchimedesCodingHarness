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
    session: Session;
    isActive: boolean;
    language: 'es' | 'en';
    onSelect: (sessionId: number, workspacePath: string, phase: Phase, learningMode: boolean) => void;
    t: any;
}

export default function ConversationItem({
    session,
    isActive,
    language,
    onSelect,
    t
}: Props) {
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
        <button
            onClick={() => onSelect(session.id, session.workspace_path, session.current_phase as Phase, session.learning_mode)}
            className={`w-full text-left p-3 rounded-xl border transition flex flex-col gap-1.5 ${
                isActive
                    ? 'bg-indigo-600/15 border-indigo-500/40 text-indigo-100 shadow-lg shadow-indigo-950/20'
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

            <div className="flex items-center justify-between mt-1 text-[9px] w-full">
                <span className={`px-1.5 py-0.5 rounded font-semibold ${
                    isActive ? 'bg-indigo-500/25 text-indigo-200' : 'bg-gray-800 text-gray-400'
                }`}>
                    {getPhaseLabel(session.current_phase)}
                </span>
                {session.learning_mode && (
                    <span className="text-indigo-400 font-bold flex items-center gap-0.5">
                        🎓 Socrates
                    </span>
                )}
            </div>
        </button>
    );
}
