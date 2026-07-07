import { useState, useEffect } from 'react';

interface Tip {
  title: string;
  description: string;
  source?: string;
}

interface Props {
  recommendations?: any[];
  language: 'es' | 'en';
}

const FALLBACK_TIPS_EN: Tip[] = [
  {
    title: "Optimize Code Context",
    description: "Keep functions focused and small. Large monolithic files increase LLM token usage and slow down the validation cycle.",
    source: "Clean Architecture"
  },
  {
    title: "Strong Typing Benefits",
    description: "Define explicit interfaces instead of using 'any'. This helps the Developer Agent compile code error-free on the first run.",
    source: "TypeScript Best Practices"
  },
  {
    title: "Interactive Socrates",
    description: "Click the 'Learn' brain button on any recommendation in the sidebar to have AgentSocrates explain the underlying concept.",
    source: "Socratic Method"
  },
  {
    title: "Compilation Checks",
    description: "The Developer Agent automatically runs compilation and test validations. Add a script command 'npm run build' for auto-checks.",
    source: "ADK Workflow"
  },
  {
    title: "Clean Git History",
    description: "Write descriptive, conventional commit messages. This helps the GitFlow manager agent auto-generate accurate CHANGELOGs.",
    source: "GitFlow Standard"
  }
];

const FALLBACK_TIPS_ES: Tip[] = [
  {
    title: "Optimiza el Contexto",
    description: "Mantén las funciones pequeñas y enfocadas. Los archivos gigantes incrementan el uso de tokens y ralentizan las validaciones.",
    source: "Arquitectura Limpia"
  },
  {
    title: "Tipado Estricto",
    description: "Define interfaces explícitas en lugar de usar 'any'. Esto ayuda al agente de desarrollo a compilar el código sin errores a la primera.",
    source: "Buenas Prácticas de TS"
  },
  {
    title: "Sócrates Interactivo",
    description: "Haz clic en el botón 'Aprender' 🧠 de cualquier recomendación en la barra lateral para que el Agente Sócrates te explique el concepto.",
    source: "Método Socrático"
  },
  {
    title: "Validación de Compilación",
    description: "El agente de desarrollo ejecuta comprobaciones de compilación de forma automática. Asegúrate de tener configurado un script de test.",
    source: "Flujo ADK"
  },
  {
    title: "Historial de Git Limpio",
    description: "Escribe commits descriptivos siguiendo la convención de conventional commits. Esto ayuda al agente GitFlow a documentar los cambios.",
    source: "Estándar GitFlow"
  }
];

export default function LearningTips({ recommendations = [], language }: Props) {
  const [currentTip, setCurrentTip] = useState<Tip | null>(null);
  const [fade, setFade] = useState(true);
  const [progress, setProgress] = useState(0);

  // Compile tips: dynamic ones from Coach analysis + fallback tips
  const getTipsPool = (): Tip[] => {
    const dynamicTips: Tip[] = (recommendations || []).map(rec => ({
      title: rec.title,
      description: rec.description,
      source: language === 'es' ? 'Análisis del Workspace' : 'Workspace Analysis'
    }));

    const fallbacks = language === 'es' ? FALLBACK_TIPS_ES : FALLBACK_TIPS_EN;
    return [...dynamicTips, ...fallbacks];
  };

  useEffect(() => {
    const tipsPool = getTipsPool();
    if (tipsPool.length === 0) return;

    // Pick first tip initially
    setCurrentTip(tipsPool[0]);

    // Interval for rotation (every 10 seconds)
    const rotationInterval = setInterval(() => {
      setFade(false);
      setTimeout(() => {
        const currentPool = getTipsPool();
        setCurrentTip(prev => {
          if (!prev) return currentPool[0];
          const currentIndex = currentPool.findIndex(t => t.title === prev.title);
          const nextIndex = (currentIndex + 1) % currentPool.length;
          return currentPool[nextIndex];
        });
        setFade(true);
        setProgress(0);
      }, 500); // Wait for fade-out transition
    }, 10000);

    // Progress bar sub-interval (runs every 100ms)
    const progressInterval = setInterval(() => {
      setProgress(p => Math.min(p + 1, 100));
    }, 100);

    return () => {
      clearInterval(rotationInterval);
      clearInterval(progressInterval);
    };
  }, [recommendations, language]);

  if (!currentTip) return null;

  return (
    <div className="ml-2 mt-4 max-w-xl bg-indigo-950/20 border border-indigo-500/20 rounded-2xl p-4 shadow-lg backdrop-blur-md animate-fade-in relative overflow-hidden transition-all duration-500 hover:border-indigo-500/40">
      {/* Decorative Top Accent Glow */}
      <div className="absolute top-0 left-0 w-full h-[1.5px] bg-gradient-to-r from-transparent via-indigo-400 to-transparent opacity-60"></div>
      
      {/* Progress bar line at the bottom */}
      <div className="absolute bottom-0 left-0 h-[2px] bg-indigo-500/30 transition-all duration-100 ease-linear" style={{ width: `${progress}%` }} />

      <div className={`flex items-start gap-3 transition-opacity duration-500 ${fade ? 'opacity-100' : 'opacity-0'}`}>
        <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-2.5 flex items-center justify-center shrink-0 shadow-inner">
          <span className="text-xl animate-pulse">🧠</span>
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold tracking-wider text-indigo-400 uppercase">
              {language === 'es' ? 'Sugerencia de Aprendizaje' : 'Learning Insight'}
            </span>
            {currentTip.source && (
              <span className="text-[9px] bg-indigo-950/50 text-indigo-300/80 px-2 py-0.5 rounded-full border border-indigo-500/10 font-mono">
                {currentTip.source}
              </span>
            )}
          </div>
          <h4 className="text-sm font-semibold text-white mt-1">
            {currentTip.title}
          </h4>
          <p className="text-xs text-gray-300 mt-1.5 leading-relaxed font-sans">
            {currentTip.description}
          </p>
        </div>
      </div>
    </div>
  );
}
