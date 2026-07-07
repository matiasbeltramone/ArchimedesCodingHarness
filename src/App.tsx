import { useState, useEffect, type FormEvent } from 'react';
import { translations } from './locales/translations';
import { api } from './services/api';
import { useAgentPolling } from './hooks/useAgentPolling';
import type { Phase } from './types';

// Components
import AuthScreen from './components/auth/AuthScreen';
import Header from './components/layout/Header';
import PhaseProgressBar from './components/layout/PhaseProgressBar';
import AgentSidebar from './components/layout/AgentSidebar';
import ConversationSidebar from './components/layout/ConversationSidebar';
import TelemetryDashboard from './components/dashboard/TelemetryDashboard';
import ChatInputForm from './components/chat/ChatInputForm';
import ChatMessage from './components/chat/ChatMessage';
import ActionApproval from './components/chat/ActionApproval';
import PhaseTransitionApproval from './components/chat/PhaseTransitionApproval';
import AgentRunSummaryCard from './components/chat/AgentRunSummaryCard';
import CompactActivity from './components/chat/CompactActivity';
import LearningTips from './components/chat/LearningTips';

export default function App() {
  // Authentication State
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (token) {
      try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
        const decoded = JSON.parse(jsonPayload);
        setIsAdmin(decoded.role === 'admin');
      } catch (e) {
        setIsAdmin(false);
      }
    } else {
      setIsAdmin(false);
    }
  }, [token]);

  const handleSignOut = () => {
    localStorage.removeItem('token');
    setToken(null);
    window.location.reload();
  };

  // Global App State
  const [language, setLanguage] = useState<'es' | 'en'>('es');
  const t = translations[language];

  const [showDashboard, setShowDashboard] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [workspacePath, setWorkspacePath] = useState('/Users/nicolas/Code/gemma_sdk_ag');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [learningMode, setLearningMode] = useState(false);
  const [refreshSessionsTrigger, setRefreshSessionsTrigger] = useState(0);
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(() => {
    const saved = localStorage.getItem('currentSessionId');
    return saved ? Number(saved) : null;
  });

  // Custom hook for backend event polling
  const {
    logs, setLogs, addLog,
    isRunning, setIsRunning,
    activeAgent,
    currentPhase, setCurrentPhase
  } = useAgentPolling();

  // If there is no token, redirect to the Auth screen
  if (!token) {
    return <AuthScreen onLoginSuccess={setToken} />;
  }

  // Initial load of user state
  useEffect(() => {
    if (!token) return;
    api.fetchState(currentSessionId || undefined).then(data => {
      if (data.id) {
        setCurrentSessionId(data.id);
        localStorage.setItem('currentSessionId', String(data.id));
      }
      if (data.currentPhase) setCurrentPhase(data.currentPhase);
      if (data.learningMode !== undefined) setLearningMode(data.learningMode);
      if (data.language) setLanguage(data.language);
      if (data.workspace_path) setWorkspacePath(data.workspace_path);

      if (data.id) {
        api.fetchSessionHistory(data.id).then(setLogs).catch(console.error);
      }
    }).catch(console.error);
  }, [token, setCurrentPhase]);

  // Refresh conversation list when run state changes
  useEffect(() => {
    if (!isRunning) {
      setRefreshSessionsTrigger(prev => prev + 1);
    }
  }, [isRunning]);

  // --- HANDLERS TO SYNC UI WITH BACKEND ---
  const handleLanguageChange = async (newLang: 'es' | 'en') => {
    setLanguage(newLang);
    if (currentSessionId) {
      try {
        await api.setLanguage(newLang, currentSessionId);
      } catch (err) {
        console.error('Error al sincronizar el idioma con el backend:', err);
      }
    }
  };

  const handleLearningModeChange = async (newMode: boolean) => {
    setLearningMode(newMode);
    if (currentSessionId) {
      try {
        await api.setLearningMode(newMode, currentSessionId);
      } catch (err) {
        console.error('Error al sincronizar el modo aprendizaje con el backend:', err);
      }
    }
  };
  // ------------------------------------------------

  const handleNewConversation = async () => {
    try {
      const newSession = await api.createNewSession(workspacePath);
      if (newSession && newSession.id) {
        setCurrentSessionId(newSession.id);
        localStorage.setItem('currentSessionId', String(newSession.id));
        setWorkspacePath(newSession.workspace_path);
        setCurrentPhase(newSession.current_phase as Phase);
        setLearningMode(newSession.learning_mode);
        setLogs([]);
        setRefreshSessionsTrigger(prev => prev + 1);
      }
    } catch (err) {
      console.error('Error starting new conversation:', err);
    }
  };

  const handleSetupWorkspace = async () => {
    setIsRunning(true);
    addLog({ agent: 'System', message: `${t.connectingWorkspace} ${workspacePath}...`, type: 'info' });
    try {
      await api.setupWorkspace(workspacePath, currentSessionId || undefined);
      setRefreshSessionsTrigger(prev => prev + 1);
    } catch (err) {
      addLog({ agent: 'System', message: t.connectionError, type: 'error' });
      setIsRunning(false);
    }
  };

  const handleSelectConversation = async (sessionId: number, path: string, phase: Phase, mode: boolean) => {
    try {
      await api.selectWorkspace(path, sessionId);
      setWorkspacePath(path);
      setCurrentPhase(phase);
      setLearningMode(mode);
      setCurrentSessionId(sessionId);
      localStorage.setItem('currentSessionId', String(sessionId));
      const history = await api.fetchSessionHistory(sessionId);
      setLogs(history);
    } catch (err) {
      console.error('Error selecting conversation:', err);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() && !selectedImage) return;
    if (isRunning) return;

    const userPrompt = prompt.trim();
    const userImage = selectedImage;

    setPrompt('');
    setSelectedImage(null);
    setIsRunning(true);

    addLog({
      agent: t.you,
      message: userPrompt || (language === 'es' ? 'Imagen enviada' : 'Image sent'),
      type: 'user',
      meta: userImage ? { image: userImage } : undefined
    });

    try {
      await api.sendMessage(userPrompt, workspacePath, userImage, currentSessionId || undefined);
    } catch (err) {
      addLog({ agent: 'System', message: t.chatError, type: 'error' });
      setIsRunning(false);
    }
  };

  const handleStopAgent = async () => {
    try {
      await api.stopAgent();
    } catch (err) {
      console.error('Error stopping agent:', err);
    }
  };

  const handleSendSystemMessage = async (messagePrompt: string) => {
    if (isRunning) return;
    setIsRunning(true);
    addLog({
      agent: t.you,
      message: messagePrompt,
      type: 'user'
    });
    try {
      await api.sendMessage(messagePrompt, workspacePath, null, currentSessionId || undefined);
    } catch (err) {
      addLog({ agent: 'System', message: t.chatError, type: 'error' });
      setIsRunning(false);
    }
  };

  // Dynamically extract recommendations from session history logs
  const recommendations: any[] = [];
  logs.forEach(log => {
    if (log.agent === 'AgentCoach' && log.message && log.message.includes('"insights":')) {
      try {
        const jsonMatch = log.message.match(/\{[\s\S]*"insights"[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (parsed.insights && Array.isArray(parsed.insights)) {
            parsed.insights.forEach((insight: any) => {
              if (!recommendations.some(r => r.title === insight.title)) {
                recommendations.push(insight);
              }
            });
          }
        }
      } catch (e) {
        // Ignore parsing errors for malformed agent responses
      }
    }
  });

  return (
    <div className="flex flex-col h-screen text-gray-100 overflow-hidden font-sans bg-[#0B0F19]">
      <Header
        language={language}
        setLanguage={handleLanguageChange}
        learningMode={learningMode}
        setLearningMode={handleLearningModeChange}
        showDashboard={showDashboard}
        setShowDashboard={setShowDashboard}
        isAdmin={isAdmin}
        onSignOut={handleSignOut}
        t={t}
      />

      <PhaseProgressBar
        currentPhase={currentPhase}
        setCurrentPhase={setCurrentPhase}
        t={t}
      />

      {showDashboard ? (
        <TelemetryDashboard language={language} onClose={() => setShowDashboard(false)} />
      ) : (
        <main className="flex-1 flex overflow-hidden max-w-[1600px] w-full mx-auto p-6 gap-6 relative z-0">

          <ConversationSidebar
            language={language}
            activeWorkspacePath={workspacePath}
            currentSessionId={currentSessionId}
            onSelectConversation={handleSelectConversation}
            onNewConversation={handleNewConversation}
            refreshTrigger={refreshSessionsTrigger}
            t={t}
          />

          <section className="flex-1 bg-gray-900/40 border border-white/5 rounded-2xl flex flex-col overflow-hidden shadow-2xl shadow-black/40 relative">
            <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
              {logs.length === 0 && (
                <ChatMessage log={{ agent: 'Coach', message: t.welcomeMsg, type: 'response' }} translations={t} language={language} />
              )}

              {logs.map((log, idx) => {
                // 1. Phase Interception (Early Intervention)
                if (log.type === 'require_confirmation_phase') {
                  return <PhaseTransitionApproval key={idx} log={log} translations={t} language={language} />;
                }

                // 2. File write, delete, or command approvals
                if (log.type.includes('require_confirmation')) {
                  return <ActionApproval key={idx} log={log} translations={t} language={language} isOrchestratorRunning={isRunning} />;
                }

                // 3. Final collapsible summary of the agent execution
                if (log.type === 'agent_run_summary') {
                  return <AgentRunSummaryCard key={idx} summary={log.meta} language={language} />;
                }

                // 4. Live terminal-style activity (Thinking, Exploring, Editing)
                if (log.type.startsWith('agent_activity_') || log.type === 'info') {
                  return <CompactActivity key={idx} log={log} />;
                }

                // 5. Standard and Socratic messages
                return <ChatMessage key={idx} log={log} translations={t} language={language} onSendSystemMessage={handleSendSystemMessage} />;
              })}

              {/* VISUAL "THINKING" INDICATOR */}
              {isRunning && activeAgent && (
                <div className="flex items-center gap-3 text-sm font-mono text-indigo-400 animate-pulse pl-4 py-3 border-l-2 border-indigo-500 ml-2 mt-4 bg-indigo-500/5 rounded-r-xl w-max pr-6">
                  <div className="w-4 h-4 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin"></div>
                  <span className="font-bold">{activeAgent}</span> is processing tasks...
                </div>
              )}

              {isRunning && activeAgent && learningMode && (
                <LearningTips recommendations={recommendations} language={language} />
              )}
            </div>

            <ChatInputForm
              prompt={prompt} setPrompt={setPrompt}
              selectedImage={selectedImage} setSelectedImage={setSelectedImage}
              isRunning={isRunning}
              onSubmit={handleSubmit} onStop={handleStopAgent}
              t={t} language={language}
            />
          </section>

          <AgentSidebar
            workspacePath={workspacePath} setWorkspacePath={setWorkspacePath}
            isRunning={isRunning} activeAgent={activeAgent}
            learningMode={learningMode} onSetupWorkspace={handleSetupWorkspace}
            t={t}
            recommendations={recommendations}
            onSendSystemMessage={handleSendSystemMessage}
            language={language}
          />

        </main>
      )}
    </div>
  );
}