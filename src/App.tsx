import React, { useState, useEffect, useRef } from 'react';

interface EventLog {
  agent: string;
  message: string;
  type: string;
  meta?: any;
}

const translations = {
  es: {
    title: '🌌 Antigravity Multi-Agent Coach',
    learningMode: 'Modo Aprendizaje',
    connected: 'Conectado a Gemma 4',
    activePhase: 'Fase Activa',
    coachPhase: '1. Detección de Contexto',
    analystPhase: '2. Análisis de Feature',
    developerPhase: '3. Desarrollo de Solución',
    
    startAnalyst: 'Iniciar Análisis de Feature ➔',
    startDeveloper: 'Iniciar Desarrollo & Solución ➔',
    startNewCycle: 'Comenzar Nuevo Ciclo ➔',
    
    workspaceTitle: 'Workspace Activo',
    connectBtn: 'Conectar y Analizar Workspace',
    workspaceDesc: 'Los agentes crearán, leerán y testearán código dentro de este directorio.',
    agentStatusTitle: 'Estado de Agentes',
    
    agentCoachDesc: 'Evalúa la estructura general, archivos de configuración, dependencias y código base antes del desglose de features.',
    agentGitFlowDesc: 'Prepara ramas de feature y gestiona las fusiones y commits siguiendo GitFlow.',
    agentAnalystDesc: 'Desglosa los requerimientos del usuario en especificaciones técnicas de features.',
    agentDevDesc: 'Implementa soluciones y edita archivos en el workspace según la feature.',
    agentReviewerDesc: 'Audita el diseño y estilo del código, ejecutando validaciones de calidad y linters.',
    agentValidatorDesc: 'Ejecuta y verifica tests en el proyecto mediante pytest o scripts.',
    agentReleaseDesc: 'Gestiona el versionado semántico del proyecto, package.json y el archivo CHANGELOG.md.',
    agentSocratesDesc: 'Genera micro-momentos de aprendizaje y preguntas socráticas para profundizar en conceptos técnicos desarrollados.',
    
    confirmWriteTitle: 'Confirmar Escritura de Archivo',
    fileLabel: 'Archivo:',
    contentLabel: 'Contenido a escribir:',
    rejectBtn: 'Rechazar',
    approveWriteBtn: 'Aprobar Escritura',
    writeApproved: '✓ ESCRITURA APROBADA',
    writeRejected: '✗ ESCRITURA RECHAZADA',
    
    confirmPhaseTitle: 'Confirmación de Fase',
    requestedPhase: 'Fase solicitada:',
    assignedAgent: 'Agente asignado:',
    commentsLabel: 'Ajustes a la especificación / Comentarios (Opcional):',
    commentsPlaceholder: 'Comenta o edita la especificación para el agente...',
    stopCycleBtn: 'Detener Ciclo',
    startPhaseBtn: 'Iniciar Fase',
    phaseStarted: '✓ FASE INICIADA',
    phaseCancelled: '✗ FASE CANCELADA',
    
    confirmDeleteTitle: 'Confirmar Eliminación de Archivo',
    deleteConfirmText: '¿Estás seguro de que deseas eliminar permanentemente el siguiente archivo del workspace?',
    deleteBtn: 'Eliminar Archivo',
    deleteApproved: '✓ ARCHIVO ELIMINADO',
    deleteRejected: '✗ ELIMINACIÓN RECHAZADA',
    
    confirmCommandTitle: 'Confirmar Ejecución de Comando',
    commandConfirmText: 'Se solicita ejecutar el siguiente comando en la raíz del workspace:',
    runCommandBtn: 'Ejecutar Comando',
    commandApproved: '✓ COMANDO EJECUTADO',
    commandRejected: '✗ EJECUCIÓN RECHAZADA',
    
    processingPlaceholder: 'Los agentes están procesando...',
    inputPlaceholder: 'Escribe tu requerimiento aquí...',
    sendBtn: 'Enviar',
    
    showLess: '▲ Mostrar menos',
    showMore: '▼ Ver respuesta completa',
    
    welcomeMsg: '¡Hola! Bienvenido al Coach Multi-Agente. Para comenzar, por favor verifica o ingresa la ruta del Workspace Activo en la barra lateral derecha y presiona "Conectar y Analizar Workspace". Esto permitirá al Coach estudiar tus archivos y dependencias para poder guiarte.',
    connectingWorkspace: 'Conectando y analizando el workspace en:',
    backendError: 'El servidor backend retornó un error de configuración.',
    connectionError: 'No se pudo conectar con el servidor backend en http://localhost:8080. Por favor, asegúrate de haber ejecutado el comando "npm run dev:all" para iniciar el servidor de agentes concurrentemente con el frontend.',
    chatError: 'Error al conectar con el servidor backend.',
    cycleStartError: 'No se pudo iniciar el ciclo de agentes.',
    approveError: 'No se pudo enviar la decisión al servidor.',
    approveConnectionError: 'Error de conexión con el backend.',
    you: 'Tú'
  },
  en: {
    title: '🌌 Antigravity Multi-Agent Coach',
    learningMode: 'Learning Mode',
    connected: 'Connected to Gemma 4',
    activePhase: 'Active Phase',
    coachPhase: '1. Context & Setup',
    analystPhase: '2. Feature Analysis',
    developerPhase: '3. Development & Solution',
    
    startAnalyst: 'Start Feature Analysis ➔',
    startDeveloper: 'Start Development & Solution ➔',
    startNewCycle: 'Start New Cycle ➔',
    
    workspaceTitle: 'Active Workspace',
    connectBtn: 'Connect and Analyze Workspace',
    workspaceDesc: 'The agents will create, read, and test code inside this directory.',
    agentStatusTitle: 'Agents Status',
    
    agentCoachDesc: 'Evaluates the general structure, configuration files, dependencies, and code base before detailing features.',
    agentGitFlowDesc: 'Prepares feature branches and manages merges and commits following GitFlow.',
    agentAnalystDesc: 'Breaks down user requirements into technical specifications for features.',
    agentDevDesc: 'Implements solutions and edits files in the workspace based on the feature.',
    agentReviewerDesc: 'Audits the code design and style, running quality validation and linters.',
    agentValidatorDesc: 'Runs and verifies tests in the project using pytest or custom scripts.',
    agentReleaseDesc: 'Manages semantic versioning of the project, package.json, and the CHANGELOG.md file.',
    agentSocratesDesc: 'Generates micro-learning moments and Socratic questions to deepen understanding of technical concepts.',
    
    confirmWriteTitle: 'Confirm File Write',
    fileLabel: 'File:',
    contentLabel: 'Content to write:',
    rejectBtn: 'Reject',
    approveWriteBtn: 'Approve Write',
    writeApproved: '✓ WRITE APPROVED',
    writeRejected: '✗ WRITE REJECTED',
    
    confirmPhaseTitle: 'Phase Confirmation',
    requestedPhase: 'Requested phase:',
    assignedAgent: 'Assigned agent:',
    commentsLabel: 'Adjustments to the specification / Comments (Optional):',
    commentsPlaceholder: 'Comment or edit the specification for the agent...',
    stopCycleBtn: 'Stop Cycle',
    startPhaseBtn: 'Start Phase',
    phaseStarted: '✓ PHASE STARTED',
    phaseCancelled: '✗ PHASE CANCELLED',
    
    confirmDeleteTitle: 'Confirm File Deletion',
    deleteConfirmText: 'Are you sure you want to permanently delete the following file from the workspace?',
    deleteBtn: 'Delete File',
    deleteApproved: '✓ FILE DELETED',
    deleteRejected: '✗ DELETION REJECTED',
    
    confirmCommandTitle: 'Confirm Command Execution',
    commandConfirmText: 'Executing the following command in the workspace root is requested:',
    runCommandBtn: 'Run Command',
    commandApproved: '✓ COMMAND EXECUTED',
    commandRejected: '✗ EXECUTION REJECTED',
    
    processingPlaceholder: 'The agents are processing...',
    inputPlaceholder: 'Write your requirement here...',
    sendBtn: 'Send',
    
    showLess: '▲ Show less',
    showMore: '▼ View full response',
    
    welcomeMsg: 'Hello! Welcome to the Multi-Agent Coach. To start, please verify or enter the path of the Active Workspace in the right sidebar and press "Connect and Analyze Workspace". This will allow the Coach to study your files and dependencies to guide you.',
    connectingWorkspace: 'Connecting and analyzing workspace at:',
    backendError: 'The backend server returned a configuration error.',
    connectionError: 'Could not connect to the backend server at http://localhost:8080. Please make sure you have run the command "npm run dev:all" to start the agent server concurrently with the frontend.',
    chatError: 'Error connecting to the backend server.',
    cycleStartError: 'Could not start the agent cycle.',
    approveError: 'Could not send the decision to the server.',
    approveConnectionError: 'Connection error with the backend.',
    you: 'You'
  }
};

function CollapsibleLog({ log, t }: { log: EventLog; t: any }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const shouldCollapse = log.message.length > 250;
  const displayMessage = shouldCollapse && !isExpanded 
    ? log.message.slice(0, 250) + '...' 
    : log.message;

  return (
    <div className="self-start max-w-[80%] flex flex-col gap-1 items-start animate-fade-in w-full">
      <span className="text-xs text-gray-400 font-semibold px-2">{log.agent}</span>
      <div className="bg-white/5 border border-white/5 rounded-2xl rounded-tl-sm px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap w-full relative">
        {displayMessage}
        {shouldCollapse && (
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="mt-2 text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition focus:outline-none"
          >
            {isExpanded ? t.showLess : t.showMore}
          </button>
        )}
      </div>
    </div>
  );
}

function appendNewEvents(prevLogs: EventLog[], newEvents: EventLog[]): EventLog[] {
  const combined = [...prevLogs, ...newEvents];
  const finishedAgents = newEvents
    .filter(e => e.type === 'agent_run_summary')
    .map(e => e.agent);
  if (finishedAgents.length > 0) {
    return combined.filter(e => !(finishedAgents.includes(e.agent) && e.type.startsWith('agent_activity_')));
  }
  return combined;
}

function AgentRunSummaryCard({ summary, t, language }: { summary: any; t: any; language: string }) {
  const [isOpen, setIsOpen] = useState(true);
  const durationSec = (summary.durationMs / 1000).toFixed(1);
  const workedText = language === 'es' 
    ? `Trabajó durante ${durationSec}s` 
    : `Worked for ${durationSec}s`;

  return (
    <div className="self-center w-full max-w-xl bg-gray-950/40 border border-white/5 rounded-2xl overflow-hidden shadow-xl my-2 backdrop-blur-md">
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
          {summary.activities && summary.activities.map((act: any, idx: number) => {
            if (act.type === 'thought') {
              const sec = (act.meta?.durationMs / 1000).toFixed(1);
              return (
                <div key={idx} className="flex items-center gap-2 text-[11px] text-gray-400 ml-2">
                  <span className="text-amber-400 text-xs">⚡</span>
                  <span>{language === 'es' ? `Pensó durante ${sec}s` : `Thought for ${sec}s`}</span>
                </div>
              );
            }
            if (act.type === 'explore') {
              const base = act.meta?.filename.split('/').pop() || act.meta?.filename;
              return (
                <div key={idx} className="flex items-center gap-2 text-[11px] text-gray-400 ml-2">
                  <span className="text-sky-400 text-xs">📂</span>
                  <span>{language === 'es' ? `Exploró el archivo:` : `Explored file:`} <code className="text-indigo-300 font-mono">{base}</code></span>
                </div>
              );
            }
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

interface RunData {
  id: number;
  workspace_path: string;
  agent_name: string;
  prompt: string;
  response: string;
  status: string;
  turns_count: number;
  created_at: string;
}

interface EventData {
  id: number;
  run_id: number;
  event_type: string;
  message: string;
  meta: any;
  created_at: string;
}

function TelemetryDashboard({ language, onClose }: { language: 'es' | 'en'; onClose: () => void }) {
  const [data, setData] = useState<{ runs: RunData[]; events: EventData[] }>({ runs: [], events: [] });
  const [loading, setLoading] = useState(true);
  const [expandedRunId, setExpandedRunId] = useState<number | null>(null);

  const fetchTelemetry = async () => {
    setLoading(true);
    try {
      const res = await fetch('http://localhost:8080/telemetry');
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (err) {
      console.error('Error fetching telemetry:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTelemetry();
  }, []);

  // Compute stats
  const totalRuns = data.runs.length;
  const successRuns = data.runs.filter(r => r.status === 'success').length;
  const abortedRuns = data.runs.filter(r => r.status === 'aborted').length;
  const errorRuns = data.runs.filter(r => r.status === 'error').length;
  const successRate = totalRuns > 0 ? Math.round((successRuns / totalRuns) * 100) : 0;
  
  const avgTurns = totalRuns > 0 
    ? (data.runs.reduce((acc, r) => acc + (r.turns_count || 0), 0) / totalRuns).toFixed(1)
    : '0';

  return (
    <div className="flex-1 flex flex-col overflow-hidden max-w-7xl w-full mx-auto p-6 gap-6">
      {/* Top Title/Back Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-100 flex items-center gap-2">
            <span>📊</span> {language === 'es' ? 'Panel de Telemetría e Historial de Agentes' : 'Telemetry Dashboard & Agent History'}
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            {language === 'es' 
              ? 'Analiza el razonamiento interno, herramientas llamadas y optimizaciones de bucles en tiempo real.' 
              : 'Analyze internal reasoning, tool execution logs, and loops prevention metrics in real-time.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchTelemetry}
            className="px-4 py-2 bg-white/5 border border-white/10 hover:bg-white/10 text-gray-200 text-xs font-bold rounded-xl transition flex items-center gap-1.5"
          >
            <span>🔄</span> {language === 'es' ? 'Actualizar' : 'Refresh'}
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5"
          >
            <span>🚪</span> {language === 'es' ? 'Volver al Chat' : 'Back to Chat'}
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-gray-900/40 border border-white/5 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-1 shadow-lg">
          <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
            {language === 'es' ? 'Ejecuciones Totales' : 'Total Executions'}
          </span>
          <span className="text-3xl font-black text-gray-100">{totalRuns}</span>
        </div>
        <div className="bg-gray-900/40 border border-white/5 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-1 shadow-lg">
          <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest">
            {language === 'es' ? 'Tasa de Éxito' : 'Success Rate'}
          </span>
          <span className="text-3xl font-black text-emerald-400">{successRate}%</span>
        </div>
        <div className="bg-gray-900/40 border border-white/5 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-1 shadow-lg">
          <span className="text-[10px] text-amber-400 font-bold uppercase tracking-widest">
            {language === 'es' ? 'Promedio de Turnos' : 'Average Turns'}
          </span>
          <span className="text-3xl font-black text-amber-400">{avgTurns}</span>
        </div>
        <div className="bg-gray-900/40 border border-white/5 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-1 shadow-lg">
          <span className="text-[10px] text-rose-400 font-bold uppercase tracking-widest">
            {language === 'es' ? 'Cancelados / Errores' : 'Aborted / Errors'}
          </span>
          <span className="text-3xl font-black text-rose-400">{abortedRuns + errorRuns}</span>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex gap-6 overflow-hidden">
        {/* Left Side: Runs List */}
        <div className="flex-1 bg-gray-900/40 border border-white/5 rounded-2xl backdrop-blur-xl flex flex-col overflow-hidden shadow-2xl">
          <div className="p-4 border-b border-white/5 text-xs font-bold text-gray-300 bg-gray-950/20">
            {language === 'es' ? 'Historial de Ejecuciones Recientes' : 'Recent Runs History'}
          </div>
          
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center h-48 text-xs text-gray-400">
                <span className="animate-spin mr-2">🔄</span> Loading telemetry data...
              </div>
            ) : data.runs.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-xs text-gray-500 gap-2">
                <span>📭</span> {language === 'es' ? 'No hay ejecuciones registradas en la base de datos.' : 'No run logs saved in the database yet.'}
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {data.runs.map(run => {
                  const isExpanded = expandedRunId === run.id;
                  const runEvents = data.events.filter(e => e.run_id === run.id);
                  const dateStr = new Date(run.created_at).toLocaleString();
                  
                  return (
                    <div key={run.id} className="transition hover:bg-white/[0.01]">
                      {/* Run Header Row */}
                      <div
                        onClick={() => setExpandedRunId(isExpanded ? null : run.id)}
                        className="p-4 flex items-center justify-between cursor-pointer gap-4"
                      >
                        <div className="flex items-center gap-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            run.status === 'success' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                            run.status === 'aborted' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                            run.status === 'error' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                            'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                          }`}>
                            {run.status.toUpperCase()}
                          </span>
                          <div>
                            <div className="text-xs font-bold text-gray-200">{run.agent_name}</div>
                            <div className="text-[10px] text-gray-500 mt-0.5 max-w-lg truncate">{run.prompt}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-xs">
                          <span className="text-gray-400 text-[11px] font-medium">{run.turns_count} {language === 'es' ? 'turnos' : 'turns'}</span>
                          <span className="text-gray-500 text-[10px] hidden md:inline">{dateStr}</span>
                          <span className="text-gray-400">{isExpanded ? '▼' : '▶'}</span>
                        </div>
                      </div>

                      {/* Expanded Section showing reasoning and tool logs */}
                      {isExpanded && (
                        <div className="px-6 pb-6 pt-2 bg-gray-950/20 border-t border-white/5 flex flex-col gap-3">
                          <div className="text-[10px] text-indigo-300 font-bold uppercase tracking-wider mb-1">
                            {language === 'es' ? 'Detalles de Ejecución y Razonamiento' : 'Execution Details & Reasoning'}
                          </div>

                          {/* Raw Prompt */}
                          <div className="bg-white/5 border border-white/5 p-3.5 rounded-xl flex flex-col gap-1.5">
                            <span className="text-[9px] text-gray-400 font-bold uppercase">{language === 'es' ? 'Prompt Enviado' : 'Input Prompt'}</span>
                            <pre className="text-[11px] text-gray-300 font-mono whitespace-pre-wrap leading-relaxed">{run.prompt}</pre>
                          </div>

                          {/* Chronological Event Logs */}
                          <div className="flex flex-col gap-2">
                            <span className="text-[9px] text-gray-400 font-bold uppercase">{language === 'es' ? 'Traza de Eventos de Razonamiento' : 'Reasoning Events Trace'}</span>
                            {runEvents.length === 0 ? (
                              <p className="text-xs text-gray-500 italic px-2">{language === 'es' ? 'No hay eventos de traza para esta ejecución.' : 'No detailed events logged for this execution.'}</p>
                            ) : (
                              <div className="flex flex-col gap-1.5 pl-2 border-l border-white/10">
                                {runEvents.map(event => {
                                  let bgClass = 'bg-white/5 border-white/5';
                                  let typeLabel = event.event_type.toUpperCase();
                                  
                                  if (event.event_type === 'thought') {
                                    bgClass = 'bg-indigo-500/5 border-indigo-500/10 text-indigo-200';
                                    typeLabel = 'THOUGHT (RAZONAMIENTO)';
                                  } else if (event.event_type === 'tool_call') {
                                    bgClass = 'bg-amber-500/5 border-amber-500/10 text-amber-200';
                                    typeLabel = 'TOOL CALL (LLAMADA)';
                                  } else if (event.event_type === 'tool_response') {
                                    bgClass = 'bg-emerald-500/5 border-emerald-500/10 text-emerald-200';
                                    typeLabel = 'TOOL OUTPUT (RESPUESTA)';
                                  } else if (event.event_type === 'error') {
                                    bgClass = 'bg-rose-500/5 border-rose-500/10 text-rose-300 font-semibold';
                                    typeLabel = 'CRITICAL ERROR / ABORT';
                                  }

                                  return (
                                    <div key={event.id} className={`p-2.5 rounded-lg border text-[11px] font-mono leading-relaxed ${bgClass}`}>
                                      <div className="flex items-center justify-between text-[9px] opacity-75 font-bold mb-1">
                                        <span>[{typeLabel}]</span>
                                        <span>{new Date(event.created_at).toLocaleTimeString()}</span>
                                      </div>
                                      <div className="whitespace-pre-wrap">{event.message}</div>
                                      {event.meta && Object.keys(event.meta).length > 0 && (
                                        <details className="mt-1.5 opacity-80 cursor-pointer">
                                          <summary className="text-[9px] font-sans font-bold hover:underline">
                                            {language === 'es' ? 'Ver Parámetros/Payload' : 'View Payload Details'}
                                          </summary>
                                          <pre className="text-[10px] mt-1 p-2 bg-black/30 rounded border border-white/5 overflow-x-auto">
                                            {JSON.stringify(event.meta, null, 2)}
                                          </pre>
                                        </details>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {/* Final Response */}
                          {run.response && (
                            <div className="bg-white/5 border border-white/5 p-3.5 rounded-xl flex flex-col gap-1.5">
                              <span className="text-[9px] text-gray-400 font-bold uppercase">{language === 'es' ? 'Respuesta Final' : 'Final Response'}</span>
                              <pre className="text-[11px] text-gray-300 font-mono whitespace-pre-wrap leading-relaxed">{run.response}</pre>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [showDashboard, setShowDashboard] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [language, setLanguage] = useState<'es' | 'en'>('es');
  const t = translations[language];

  const [logs, setLogs] = useState<EventLog[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [resolvedActions, setResolvedActions] = useState<Record<string, 'approved' | 'rejected'>>({});
  const [workspacePath, setWorkspacePath] = useState('/Users/nicolas/Code/gemma_sdk_ag');
  const [phaseFeedbacks, setPhaseFeedbacks] = useState<Record<string, string>>({});
  const chatEndRef = useRef<HTMLDivElement>(null);
  const [currentPhase, setCurrentPhase] = useState<'COACH' | 'ANALYST' | 'DEVELOPER' | 'VALIDATOR' | 'RELEASE'>('COACH');
  const [learningMode, setLearningMode] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync initial log or switch initial log language dynamically
  useEffect(() => {
    setLogs(prev => {
      if (prev.length === 0 || (prev.length === 1 && (prev[0].message === translations.es.welcomeMsg || prev[0].message === translations.en.welcomeMsg))) {
        return [{
          agent: language === 'es' ? 'Coach Orquestador' : 'Orchestrator Coach',
          message: translations[language].welcomeMsg,
          type: 'response'
        }];
      }
      return prev;
    });
  }, [language]);

  useEffect(() => {
    const fetchState = async () => {
      try {
        const res = await fetch('http://localhost:8080/state');
        if (res.ok) {
          const data = await res.json();
          if (data.currentPhase) {
            setCurrentPhase(data.currentPhase);
          }
          if (data.learningMode !== undefined) {
            setLearningMode(data.learningMode);
          }
          if (data.language) {
            setLanguage(data.language);
          }
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchState();
  }, []);

  const handleToggleLearningMode = async (active: boolean) => {
    try {
      const response = await fetch('http://localhost:8080/learning-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active })
      });
      if (response.ok) {
        const data = await response.json();
        setLearningMode(data.learningMode);
        
        // Also fetch latest events to show activation log
        const evRes = await fetch('http://localhost:8080/events');
        if (evRes.ok) {
          const newEvents = await evRes.json();
          if (newEvents.length > 0) {
            setLogs(prev => appendNewEvents(prev, newEvents));
          }
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleLanguage = async (lang: 'es' | 'en') => {
    try {
      const response = await fetch('http://localhost:8080/language', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang })
      });
      if (response.ok) {
        const data = await response.json();
        setLanguage(data.language);
        
        // Also fetch latest events to show activation log
        const evRes = await fetch('http://localhost:8080/events');
        if (evRes.ok) {
          const newEvents = await evRes.json();
          if (newEvents.length > 0) {
            setLogs(prev => appendNewEvents(prev, newEvents));
          }
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleTransition = async (nextPhase: string) => {
    try {
      const response = await fetch('http://localhost:8080/phase/transition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phase: nextPhase })
      });
      if (response.ok) {
        const data = await response.json();
        setCurrentPhase(data.currentPhase);
        // Also fetch latest events to show transition log
        const evRes = await fetch('http://localhost:8080/events');
        if (evRes.ok) {
          const newEvents = await evRes.json();
          if (newEvents.length > 0) {
            setLogs(prev => appendNewEvents(prev, newEvents));
          }
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSetupWorkspace = async (targetPath = workspacePath) => {
    setIsRunning(true);
    setLogs(prev => [...prev, { agent: 'System', message: `${t.connectingWorkspace} ${targetPath}...`, type: 'info' }]);
    try {
      const response = await fetch('http://localhost:8080/workspace/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspacePath: targetPath })
      });
      if (!response.ok) {
        setLogs(prev => [...prev, { agent: 'System', message: t.backendError, type: 'error' }]);
        setIsRunning(false);
      }
    } catch (err) {
      setLogs(prev => [...prev, { agent: 'System', message: t.connectionError, type: 'error' }]);
      setIsRunning(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Polling para obtener los eventos del backend de TS
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch('http://localhost:8080/events');
        if (response.ok) {
          const newEvents: EventLog[] = await response.json();
          if (newEvents.length > 0) {
            setLogs(prev => appendNewEvents(prev, newEvents));
            
            // Actualizar agente activo
            const lastAction = [...newEvents].reverse().find(e => e.type === 'action');
            if (lastAction) {
              setActiveAgent(lastAction.agent);
            }

            // Comprobar si ha finalizado
            const hasFinished = newEvents.some(e => e.type === 'finish_success' || e.type === 'finish_error');
            if (hasFinished) {
              setIsRunning(false);
              setActiveAgent(null);
            }
          }
        }
      } catch (error) {
        console.error('Error fetching events:', error);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() && !selectedImage) return;
    if (isRunning) return;

    const userPrompt = prompt.trim();
    const userImage = selectedImage;
    setPrompt('');
    setSelectedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    setLogs(prev => [...prev, { 
      agent: t.you, 
      message: userPrompt || (language === 'es' ? 'Imagen enviada' : 'Image sent'), 
      type: 'user',
      meta: userImage ? { image: userImage } : undefined
    }]);
    setIsRunning(true);

    try {
      const response = await fetch('http://localhost:8080/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: userPrompt, workspacePath, image: userImage })
      });

      if (!response.ok) {
        setLogs(prev => [...prev, { agent: 'System', message: t.chatError, type: 'error' }]);
        setIsRunning(false);
      }
    } catch (err) {
      setLogs(prev => [...prev, { agent: 'System', message: t.cycleStartError, type: 'error' }]);
      setIsRunning(false);
    }
  };

  const handleStopAgent = async () => {
    try {
      const response = await fetch('http://localhost:8080/chat/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (response.ok) {
        console.log('Cancellation signal sent successfully.');
      } else {
        console.error('Failed to send cancellation signal.');
      }
    } catch (err) {
      console.error('Error stopping agent:', err);
    }
  };

  const handleApprove = async (actionId: string, approved: boolean, feedback?: string) => {
    try {
      const response = await fetch('http://localhost:8080/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionId, approved, feedback })
      });
      if (response.ok) {
        setResolvedActions(prev => ({ ...prev, [actionId]: approved ? 'approved' : 'rejected' }));
      } else {
        alert(t.approveError);
      }
    } catch (err) {
      console.error(err);
      alert(t.approveConnectionError);
    }
  };

  return (
    <div className="flex flex-col h-screen text-gray-100 overflow-hidden font-sans">
      {/* Header */}
      <header className="px-6 py-4 border-b border-white/5 bg-gray-950/40 backdrop-blur-md flex items-center justify-between">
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
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold transition duration-300 border ${
              learningMode
                ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300 shadow-[0_0_12px_rgba(99,102,241,0.2)]'
                : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10'
            }`}
          >
            <span>🎓</span> {t.learningMode}: {learningMode ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={() => setShowDashboard(!showDashboard)}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold transition duration-300 border ${
              showDashboard
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10'
            }`}
          >
            <span>📊</span> {language === 'es' ? 'Telemetría' : 'Telemetry'}
          </button>
          <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-full text-xs font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            {t.connected}
          </div>
        </div>
      </header>

      {/* Interactive Phase Progress Bar */}
      <div className="px-6 py-3.5 bg-gray-900/60 border-b border-white/5 flex items-center justify-between backdrop-blur-md">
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
            <button
              onClick={() => handleTransition('ANALYST')}
              className="px-4 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white transition shadow-lg shadow-indigo-500/20"
            >
              {t.startAnalyst}
            </button>
          )}
          {currentPhase === 'ANALYST' && (
            <button
              onClick={() => handleTransition('DEVELOPER')}
              className="px-4 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white transition shadow-lg shadow-blue-500/20"
            >
              {t.startDeveloper}
            </button>
          )}
          {currentPhase === 'DEVELOPER' && (
            <button
              onClick={() => handleTransition('COACH')}
              className="px-4 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-400 hover:to-cyan-500 text-white transition shadow-lg shadow-blue-500/20"
            >
              {t.startNewCycle}
            </button>
          )}
        </div>
      </div>

      {/* Main Workspace */}
      {showDashboard ? (
        <TelemetryDashboard language={language} onClose={() => setShowDashboard(false)} />
      ) : (
        <main className="flex-1 flex overflow-hidden max-w-7xl w-full mx-auto p-6 gap-6">
        {/* Chat Area */}
        <section className="flex-1 bg-gray-900/40 border border-white/5 rounded-2xl backdrop-blur-xl flex flex-col overflow-hidden shadow-2xl shadow-black/40">
          <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
            {logs.map((log, idx) => {
              if (log.type === 'user') {
                return (
                  <div key={idx} className="self-end max-w-[80%] flex flex-col gap-1 items-end animate-fade-in">
                    <span className="text-xs text-gray-400 font-semibold px-2">{t.you}</span>
                    <div className="bg-indigo-600 text-white rounded-2xl rounded-tr-sm px-4 py-3 text-sm leading-relaxed shadow-lg shadow-indigo-600/10 flex flex-col gap-2">
                      {log.meta?.image && (
                        <img 
                          src={log.meta.image} 
                          alt="Uploaded content" 
                          className="max-w-xs max-h-48 rounded-lg object-contain border border-white/10" 
                        />
                      )}
                      {log.message && <div>{log.message}</div>}
                    </div>
                  </div>
                );
              }
              if (log.type === 'response') {
                return <CollapsibleLog key={idx} log={log} t={t} />;
              }
              if (log.type === 'require_confirmation_file') {
                const actionId = log.meta?.actionId;
                const status = resolvedActions[actionId];

                return (
                  <div key={idx} className="self-center w-full max-w-xl bg-gray-950/60 border border-amber-500/30 rounded-2xl p-5 flex flex-col gap-4 shadow-xl backdrop-blur-xl animate-fade-in my-2">
                    <div className="flex items-center justify-between border-b border-white/5 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-amber-400 text-lg">📝</span>
                        <span className="font-bold text-sm text-amber-200">{t.confirmWriteTitle}</span>
                      </div>
                      <span className="text-xs text-gray-500 font-mono">{log.agent}</span>
                    </div>

                    <div className="flex flex-col gap-2 text-left">
                      <div className="text-xs text-gray-400">
                        <span className="font-semibold text-gray-300">{t.fileLabel}</span> {log.meta?.nombreArchivo}
                      </div>
                      <div className="text-xs text-gray-400 flex flex-col gap-1">
                        <span className="font-semibold text-gray-300">{t.contentLabel}</span>
                        <pre className="bg-black/40 border border-white/5 rounded-lg p-3 font-mono text-[11px] text-gray-300 max-h-40 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                          {log.meta?.contenido}
                        </pre>
                      </div>
                    </div>

                    {status ? (
                      <div className={`text-center py-2 rounded-xl text-xs font-bold border ${status === 'approved' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                        {status === 'approved' ? t.writeApproved : t.writeRejected}
                      </div>
                    ) : (
                      <div className="flex gap-3 justify-end mt-2">
                        <button
                          type="button"
                          onClick={() => handleApprove(actionId, false)}
                          className="bg-white/5 hover:bg-red-500/10 border border-white/10 hover:border-red-500/20 text-gray-300 hover:text-red-400 px-4 py-2 rounded-xl text-xs font-semibold transition"
                        >
                          {t.rejectBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprove(actionId, true)}
                          className="bg-amber-500 hover:bg-amber-400 text-gray-950 px-5 py-2 rounded-xl text-xs font-bold transition shadow-lg shadow-amber-500/10"
                        >
                          {t.approveWriteBtn}
                        </button>
                      </div>
                    )}
                  </div>
                );
              }
              if (log.type === 'require_confirmation_phase') {
                const actionId = log.meta?.actionId;
                const status = resolvedActions[actionId];

                return (
                  <div key={idx} className="self-center w-full max-w-xl bg-gray-950/60 border border-indigo-500/30 rounded-2xl p-5 flex flex-col gap-4 shadow-xl backdrop-blur-xl animate-fade-in my-2">
                    <div className="flex items-center justify-between border-b border-white/5 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-indigo-400 text-lg">⏳</span>
                        <span className="font-bold text-sm text-indigo-200">{t.confirmPhaseTitle}</span>
                      </div>
                      <span className="text-xs text-gray-500 font-mono">{language === 'es' ? 'Orquestador' : 'Orchestrator'}</span>
                    </div>

                    <div className="flex flex-col gap-1 text-center py-2">
                      <div className="text-xs text-gray-400">{t.requestedPhase}</div>
                      <div className="text-base font-bold text-indigo-300">{log.meta?.fase}</div>
                      <div className="text-xs text-gray-500 mt-1">
                        {t.assignedAgent} <span className="font-mono text-indigo-400">{log.meta?.agentName}</span>
                      </div>
                    </div>

                    {!status && (
                      <div className="flex flex-col gap-1 text-left">
                        <label className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider">{t.commentsLabel}</label>
                        <textarea
                          value={phaseFeedbacks[actionId] || ''}
                          onChange={e => setPhaseFeedbacks(prev => ({ ...prev, [actionId]: e.target.value }))}
                          className="w-full bg-black/40 border border-white/5 rounded-lg p-2.5 text-xs text-gray-300 placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition leading-relaxed resize-none h-16 font-sans"
                          placeholder={t.commentsPlaceholder}
                        />
                      </div>
                    )}

                    {status ? (
                      <div className={`text-center py-2 rounded-xl text-xs font-bold border ${status === 'approved' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                        {status === 'approved' 
                          ? `${t.phaseStarted} ${phaseFeedbacks[actionId] ? `(${language === 'es' ? 'con ajustes' : 'with adjustments'}: "${phaseFeedbacks[actionId]}")` : ''}` 
                          : t.phaseCancelled}
                      </div>
                    ) : (
                      <div className="flex gap-3 justify-center mt-2">
                        <button
                          type="button"
                          onClick={() => handleApprove(actionId, false)}
                          className="bg-white/5 hover:bg-red-500/10 border border-white/10 hover:border-red-500/20 text-gray-300 hover:text-red-400 px-5 py-2.5 rounded-xl text-xs font-semibold transition"
                        >
                          {t.stopCycleBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprove(actionId, true, phaseFeedbacks[actionId])}
                          className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2.5 rounded-xl text-xs font-bold transition shadow-lg shadow-indigo-600/20"
                        >
                          {t.startPhaseBtn}
                        </button>
                      </div>
                    )}
                  </div>
                );
              }
              if (log.type === 'require_confirmation_file_delete') {
                const actionId = log.meta?.actionId;
                const status = resolvedActions[actionId];

                return (
                  <div key={idx} className="self-center w-full max-w-xl bg-gray-950/60 border border-red-500/30 rounded-2xl p-5 flex flex-col gap-4 shadow-xl backdrop-blur-xl animate-fade-in my-2">
                    <div className="flex items-center justify-between border-b border-white/5 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-red-400 text-lg">🗑️</span>
                        <span className="font-bold text-sm text-red-200">{t.confirmDeleteTitle}</span>
                      </div>
                      <span className="text-xs text-gray-500 font-mono">{log.agent}</span>
                    </div>

                    <div className="flex flex-col gap-1 text-left">
                      <div className="text-xs text-gray-400">
                        {t.deleteConfirmText}
                      </div>
                      <div className="text-sm font-bold text-red-300 mt-1 font-mono">
                        {log.meta?.nombreArchivo}
                      </div>
                    </div>

                    {status ? (
                      <div className={`text-center py-2 rounded-xl text-xs font-bold border ${status === 'approved' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                        {status === 'approved' ? t.deleteApproved : t.deleteRejected}
                      </div>
                    ) : (
                      <div className="flex gap-3 justify-end mt-2">
                        <button
                          type="button"
                          onClick={() => handleApprove(actionId, false)}
                          className="bg-white/5 hover:bg-red-500/10 border border-white/10 hover:border-red-500/20 text-gray-300 hover:text-red-400 px-4 py-2 rounded-xl text-xs font-semibold transition"
                        >
                          {t.rejectBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprove(actionId, true)}
                          className="bg-red-600 hover:bg-red-500 text-white px-5 py-2 rounded-xl text-xs font-bold transition shadow-lg shadow-red-600/20"
                        >
                          {t.deleteBtn}
                        </button>
                      </div>
                    )}
                  </div>
                );
              }
              if (log.type === 'require_confirmation_command') {
                const actionId = log.meta?.actionId;
                const status = resolvedActions[actionId];

                return (
                  <div key={idx} className="self-center w-full max-w-xl bg-gray-950/60 border border-amber-500/30 rounded-2xl p-5 flex flex-col gap-4 shadow-xl backdrop-blur-xl animate-fade-in my-2">
                    <div className="flex items-center justify-between border-b border-white/5 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-amber-400 text-lg">💻</span>
                        <span className="font-bold text-sm text-amber-200">{t.confirmCommandTitle}</span>
                      </div>
                      <span className="text-xs text-gray-500 font-mono">{log.agent}</span>
                    </div>

                    <div className="flex flex-col gap-1 text-left">
                      <div className="text-xs text-gray-400">
                        {t.commandConfirmText}
                      </div>
                      <pre className="bg-black/40 border border-white/5 rounded-lg p-3 font-mono text-xs text-gray-300 overflow-x-auto whitespace-pre-wrap leading-relaxed mt-1">
                        {log.meta?.comando}
                      </pre>
                    </div>

                    {status ? (
                      <div className={`text-center py-2 rounded-xl text-xs font-bold border ${status === 'approved' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                        {status === 'approved' ? t.commandApproved : t.commandRejected}
                      </div>
                    ) : (
                      <div className="flex gap-3 justify-end mt-2">
                        <button
                          type="button"
                          onClick={() => handleApprove(actionId, false)}
                          className="bg-white/5 hover:bg-red-500/10 border border-white/10 hover:border-red-500/20 text-gray-300 hover:text-red-400 px-4 py-2 rounded-xl text-xs font-semibold transition"
                        >
                          {t.rejectBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprove(actionId, true)}
                          className="bg-amber-500 hover:bg-amber-400 text-gray-950 px-5 py-2 rounded-xl text-xs font-bold transition shadow-lg shadow-amber-500/10"
                        >
                          {t.runCommandBtn}
                        </button>
                      </div>
                    )}
                  </div>
                );
              }
              if (log.type === 'agent_run_summary') {
                return <AgentRunSummaryCard key={idx} summary={log.meta} t={t} language={language} />;
              }
              if (log.type === 'agent_activity_explore') {
                const base = log.meta?.filename.split('/').pop() || log.meta?.filename;
                return (
                  <div key={idx} className="self-center w-full max-w-xl flex items-center gap-2 text-[11px] text-gray-500 py-1 px-4 animate-fade-in">
                    <span>📂</span> {language === 'es' ? 'Explorando' : 'Explored'}: <span className="font-mono text-gray-400">{base}</span>
                  </div>
                );
              }
              if (log.type === 'agent_activity_edit') {
                const base = log.meta?.filename.split('/').pop() || log.meta?.filename;
                const ext = log.meta?.ext || 'TS';
                let extBg = 'bg-blue-500/10 text-blue-300 border-blue-500/20';
                if (['PY'].includes(ext)) extBg = 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20';
                if (['JSON'].includes(ext)) extBg = 'bg-amber-500/10 text-amber-300 border-amber-500/20';
                if (['MD', 'TXT'].includes(ext)) extBg = 'bg-gray-500/10 text-gray-300 border-gray-500/20';
                return (
                  <div key={idx} className="self-center w-full max-w-xl flex items-center gap-2 text-[11px] text-gray-300 py-1 px-4 animate-fade-in">
                    <span>✏️</span> {language === 'es' ? 'Editando' : 'Editing'} <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${extBg}`}>{ext}</span> <span className="font-mono text-gray-200">{base}</span> <span className="text-emerald-400 font-bold">+{log.meta?.added}</span> <span className="text-red-400 font-bold">-{log.meta?.deleted}</span>
                  </div>
                );
              }
              if (log.type === 'agent_activity_thought') {
                const sec = (log.meta?.durationMs / 1000).toFixed(1);
                return (
                  <div key={idx} className="self-center w-full max-w-xl flex items-center gap-2 text-[11px] text-gray-500 py-1 px-4 animate-fade-in">
                    <span>⚡</span> {language === 'es' ? `Pensando por ${sec}s` : `Thought for ${sec}s`}
                  </div>
                );
              }
              // Logs o eventos del sistema decorados
              let colorClasses = "text-gray-400 border-white/5 bg-white/5";
              if (log.type === 'action') colorClasses = "text-sky-400 border-sky-500/20 bg-sky-500/5";
              if (log.type === 'success' || log.type === 'finish_success') colorClasses = "text-emerald-400 border-emerald-500/20 bg-emerald-500/5";
              if (log.type === 'warning') colorClasses = "text-amber-400 border-amber-500/20 bg-amber-500/5";
              if (log.type === 'error' || log.type === 'finish_error') colorClasses = "text-red-400 border-red-500/20 bg-red-500/5";

              return (
                <div key={idx} className={`self-center w-full max-w-xl text-center border rounded-lg py-2 px-4 text-xs font-medium flex items-center justify-center gap-2 ${colorClasses}`}>
                  <span>⚙️</span> [{log.agent}]: {log.message}
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          {/* Image Preview Banner */}
          {selectedImage && (
            <div className="px-4 py-2 border-t border-white/5 bg-gray-950/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img 
                  src={selectedImage} 
                  alt="Preview" 
                  className="w-10 h-10 rounded-lg object-cover border border-white/10" 
                />
                <span className="text-xs text-gray-400">
                  {language === 'es' ? 'Imagen cargada lista para enviar' : 'Image loaded, ready to send'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedImage(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="text-xs text-red-400 hover:text-red-300 font-semibold px-2 py-1 rounded bg-red-500/10 hover:bg-red-500/20 transition"
              >
                {language === 'es' ? 'Eliminar' : 'Remove'}
              </button>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-4 border-t border-white/5 bg-gray-950/20 flex gap-3 items-center">
            {/* Hidden File Input */}
            <input 
              type="file" 
              ref={fileInputRef}
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  const reader = new FileReader();
                  reader.onload = (ev) => {
                    if (ev.target?.result) {
                      setSelectedImage(ev.target.result as string);
                    }
                  };
                  reader.readAsDataURL(file);
                }
              }}
              className="hidden" 
            />

            {/* Image Upload Button */}
            <button
              type="button"
              disabled={isRunning}
              onClick={() => fileInputRef.current?.click()}
              className="p-3 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition disabled:opacity-50 flex items-center justify-center shrink-0"
              title={language === 'es' ? 'Subir imagen' : 'Upload image'}
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375 0 1 1-.75 0 .375 0 0 1 .75 0Z" />
              </svg>
            </button>

            <input
              type="text"
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              disabled={isRunning}
              className="flex-1 bg-black/20 border border-white/5 rounded-xl px-4 py-3 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition disabled:opacity-50"
              placeholder={isRunning ? t.processingPlaceholder : t.inputPlaceholder}
            />
            <button
              type="submit"
              disabled={isRunning || (!prompt.trim() && !selectedImage)}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 disabled:opacity-50 text-white font-semibold text-sm px-6 rounded-xl transition shadow-lg shadow-indigo-600/20 py-3 shrink-0"
            >
              {t.sendBtn}
            </button>
            {isRunning && (
              <button
                type="button"
                onClick={handleStopAgent}
                className="bg-red-600/85 hover:bg-red-600 text-white font-semibold text-sm px-6 rounded-xl transition shadow-lg shadow-red-600/20 py-3 shrink-0"
              >
                {language === 'es' ? 'Detener' : 'Stop'}
              </button>
            )}
          </form>
        </section>

        {/* Sidebar */}
        <aside className="w-80 bg-gray-900/40 border border-white/5 rounded-2xl backdrop-blur-xl p-5 flex flex-col gap-4 shadow-2xl shadow-black/40">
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
              onClick={() => handleSetupWorkspace()}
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
          
          <div className="flex flex-col gap-2 overflow-y-auto max-h-[calc(100vh-280px)] pr-1">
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
        </aside>
      </main>
      )}
    </div>
  );
}
