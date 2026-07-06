import { useState, useEffect, type FormEvent } from 'react';
import { translations } from './locales/translations';
import { api } from './services/api';
import { useAgentPolling } from './hooks/useAgentPolling';
import type { Phase } from './types';

// Componentes
import AuthScreen from './components/auth/AuthScreen';
import Header from './components/layout/Header';
import PhaseProgressBar from './components/layout/PhaseProgressBar';
import AgentSidebar from './components/layout/AgentSidebar';
import ConversationSidebar from './components/layout/ConversationSidebar';
import TelemetryDashboard from './components/dashboard/TelemetryDashboard';
import ChatInputForm from './components/chat/ChatInputForm';
import ChatMessage from './components/chat/ChatMessage';
import ActionApproval from './components/chat/ActionApproval';

export default function App() {
  // Estado de Autenticación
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

  // Estado Global de la App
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

  // Hook personalizado para el polling de eventos del backend
  const {
    logs, setLogs, addLog,
    isRunning, setIsRunning,
    activeAgent,
    currentPhase, setCurrentPhase
  } = useAgentPolling();

  // Si no hay token, redirigimos a la pantalla de Auth
  if (!token) {
    return <AuthScreen onLoginSuccess={setToken} />;
  }

  // Carga inicial de estado del usuario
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

  return (
    <div className="flex flex-col h-screen text-gray-100 overflow-hidden font-sans bg-[#0B0F19]">
      <Header
        language={language} setLanguage={setLanguage}
        learningMode={learningMode} setLearningMode={setLearningMode}
        showDashboard={showDashboard} setShowDashboard={setShowDashboard}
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
                // Renderizado condicional según tipo de evento
                if (log.type.includes('require_confirmation')) {
                  return <ActionApproval key={idx} log={log} translations={t} language={language} />;
                }
                return <ChatMessage key={idx} log={log} translations={t} language={language} />;
              })}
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
          />

        </main>
      )}
    </div>
  );
}