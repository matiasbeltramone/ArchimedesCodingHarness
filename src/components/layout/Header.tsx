import { api } from '../../services/api';

interface Props {
    language: 'es' | 'en';
    setLanguage: (lang: 'es' | 'en') => void;
    learningMode: boolean;
    setLearningMode: (mode: boolean) => void;
    showDashboard: boolean;
    setShowDashboard: (show: boolean) => void;
    isAdmin: boolean;
    onSignOut: () => void;
    t: any;
}

export default function Header({
    language, setLanguage,
    learningMode, setLearningMode,
    showDashboard, setShowDashboard,
    isAdmin,
    onSignOut,
    t
}: Props) {

    const handleToggleLanguage = async (lang: 'es' | 'en') => {
        try {
            const data = await api.toggleLanguage(lang);
            setLanguage(data.language);
        } catch (err) {
            console.error(err);
        }
    };

    const handleToggleLearningMode = async (active: boolean) => {
        try {
            const data = await api.toggleLearningMode(active);
            setLearningMode(data.learningMode);
        } catch (err) {
            console.error(err);
        }
    };

    return (
        <header className="px-6 py-4 border-b border-white/5 bg-gray-950/40 backdrop-blur-md flex items-center justify-between z-10 relative">
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-indigo-300 to-indigo-500 bg-clip-text text-transparent flex items-center gap-2">
                <span>🌌</span> {t.title}
            </h1>
            <div className="flex items-center gap-3">
                <button
                    onClick={() => handleToggleLanguage(language === 'es' ? 'en' : 'es')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition duration-300 border bg-white/5 border-white/10 text-gray-300 hover:bg-white/10"
                    title={language === 'es' ? 'Switch to English' : 'Cambiar a Español'}
                >
                    <span>🌐</span> {language === 'es' ? 'EN' : 'ES'}
                </button>
                <button
                    onClick={() => handleToggleLearningMode(!learningMode)}
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold transition duration-300 border ${learningMode
                            ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300 shadow-[0_0_12px_rgba(99,102,241,0.2)]'
                            : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10'
                        }`}
                >
                    <span>🎓</span> {t.learningMode}: {learningMode ? 'ON' : 'OFF'}
                </button>
                {isAdmin && (
                    <button
                        onClick={() => setShowDashboard(!showDashboard)}
                        className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold transition duration-300 border ${showDashboard
                                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                                : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10'
                            }`}
                    >
                        <span>📊</span> {language === 'es' ? 'Telemetría' : 'Telemetry'}
                    </button>
                )}
                <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-full text-xs font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    {t.connected}
                </div>
                <button
                    onClick={onSignOut}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition duration-300 border bg-rose-500/10 border-rose-500/20 text-rose-400 hover:bg-rose-500/20 hover:text-rose-300"
                    title={language === 'es' ? 'Cerrar Sesión' : 'Sign Out'}
                >
                    <span>🚪</span> {language === 'es' ? 'Salir' : 'Sign Out'}
                </button>
            </div>
        </header>
    );
}