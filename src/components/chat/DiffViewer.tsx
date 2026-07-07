import React from 'react';

interface DiffViewerProps {
    diffText: string;
    filename: string;
}

export default function DiffViewer({ diffText, filename }: DiffViewerProps) {
    const lines = diffText.split('\n');

    return (
        <div className="flex flex-col w-full rounded-xl overflow-hidden border border-white/10 bg-[#0d1117] my-3">
            {/* Cabecera del archivo */}
            <div className="bg-white/5 px-4 py-2 border-b border-white/10 flex items-center justify-between">
                <span className="font-mono text-xs text-gray-300 font-semibold">{filename}</span>
                <span className="text-[10px] uppercase tracking-wider text-gray-500">Diff View</span>
            </div>

            {/* Cuerpo del código */}
            <div className="overflow-x-auto text-[13px] font-mono leading-relaxed">
                {lines.map((line, index) => {
                    let rowClass = "px-4 py-0.5 whitespace-pre ";
                    let indicator = " ";

                    if (line.startsWith('+')) {
                        rowClass += "bg-emerald-500/15 text-emerald-300";
                        indicator = "+";
                    } else if (line.startsWith('-')) {
                        rowClass += "bg-rose-500/15 text-rose-300";
                        indicator = "-";
                    } else if (line.startsWith('@@')) {
                        rowClass += "bg-blue-500/10 text-blue-300 font-semibold";
                    } else {
                        rowClass += "text-gray-400";
                    }

                    // Eliminamos el indicador original (+, -) del texto para renderizarlo en una columna separada
                    const cleanLine = (line.startsWith('+') || line.startsWith('-')) ? line.substring(1) : line;

                    return (
                        <div key={index} className={`flex ${rowClass} min-w-max`}>
                            <span className="select-none inline-block w-4 opacity-50 mr-3 text-right">
                                {indicator}
                            </span>
                            <span>{cleanLine || ' '}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}