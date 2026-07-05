import { api } from '../../services/api';
import type { Phase } from '../../types';

interface Props {
    currentPhase: Phase;
    setCurrentPhase: (phase: Phase) => void;
    t: any;
}

export default function PhaseProgressBar({ currentPhase, setCurrentPhase, t }: Props) {

    const handleTransition = async (nextPhase: Phase) => {
        try {
            const data = await api.transitionPhase(nextPhase);
            setCurrentPhase(data.currentPhase);
        } catch (err) {
            console.error(err);
        }
    };

    return (
        <div className="px-6 py-3.5 bg-gray-900/60 border-b border-white/5 flex items-center justify-between backdrop-blur-md z-10 relative">
            <div className="flex items-center gap-6 text-xs font-semibold">
                <div className="text-[10px] text-gray-500 uppercase tracking-widest mr-2">{t.activePhase}:</div>

                <div className={`flex items-center gap-1.5 transition ${currentPhase === 'COACH' ? 'text-blue-400 font-bold' : 'text-gray-500'}`}>
                    <span className={`w-2 h-2 rounded-full ${currentPhase === 'COACH' ? 'bg-blue-400 shadow-lg shadow-blue-500/50' : 'bg-transparent border border-gray-600'}`}></span>
                    {t.coachPhase}
                </div>

                <span className="text-gray-700">➔</span>

                <div className={`flex items-center gap-1.5 transition ${currentPhase === 'ANALYST' ? 'text-purple-400 font-bold' : 'text-gray-500'}`}>
                    <span className={`w-2 h-2 rounded-full ${currentPhase === 'ANALYST' ? 'bg-purple-400 shadow-lg shadow-purple-500/50' : 'bg-transparent border border-gray-600'}`}></span>
                    {t.analystPhase}
                </div>

                <span className="text-gray-700">➔</span>

                <div className={`flex items-center gap-1.5 transition ${currentPhase === 'DEVELOPER' ? 'text-sky-400 font-bold' : 'text-gray-500'}`}>
                    <span className={`w-2 h-2 rounded-full ${currentPhase === 'DEVELOPER' ? 'bg-sky-400 shadow-lg shadow-sky-500/50' : 'bg-transparent border border-gray-600'}`}></span>
                    {t.developerPhase}
                </div>
            </div>

            <div>
                {currentPhase === 'COACH' && (
                    <button onClick={() => handleTransition('ANALYST')} className="px-4 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white transition shadow-lg shadow-indigo-500/20">
                        {t.startAnalyst}
                    </button>
                )}
                {currentPhase === 'ANALYST' && (
                    <button onClick={() => handleTransition('DEVELOPER')} className="px-4 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white transition shadow-lg shadow-blue-500/20">
                        {t.startDeveloper}
                    </button>
                )}
                {currentPhase === 'DEVELOPER' && (
                    <button onClick={() => handleTransition('COACH')} className="px-4 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-400 hover:to-cyan-500 text-white transition shadow-lg shadow-blue-500/20">
                        {t.startNewCycle}
                    </button>
                )}
            </div>
        </div>
    );
}