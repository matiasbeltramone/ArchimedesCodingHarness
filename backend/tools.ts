import { FunctionTool } from '@google/adk';
import { z } from 'zod';
import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { emitStatus, pendingResolvers, recordReadFile, recordWriteFile } from './events.js';

const execAsync = promisify(exec);

let activeWorkspacePath = process.cwd();

export function getActiveWorkspacePath() {
  return activeWorkspacePath;
}

export function setActiveWorkspacePath(newPath: string) {
  activeWorkspacePath = path.resolve(newPath);
}

function calculateDiff(oldContent: string, newContent: string): { added: number; deleted: number } {
  const oldLines = oldContent.split(/\r?\n/);
  const newLines = newContent.split(/\r?\n/);
  const m = oldLines.length;
  const n = newLines.length;
  
  if (m * n > 4000000) {
    return { added: Math.max(0, n - m), deleted: Math.max(0, m - n) };
  }
  
  const dp = Array(n + 1).fill(0);
  let prev = Array(n + 1).fill(0);
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[j] = prev[j - 1] + 1;
      } else {
        dp[j] = Math.max(dp[j - 1], prev[j]);
      }
    }
    prev = [...dp];
  }
  const lcs = dp[n];
  return { added: n - lcs, deleted: m - lcs };
}

export const escribirArchivoTool = new FunctionTool({
  name: 'escribirArchivoWorkspace',
  description: 'Writes contents or code to a file in the workspace.',
  parameters: z.object({
    nombreArchivo: z.string().describe('File name or relative path (e.g. main.py or src/App.tsx)'),
    contenido: z.string().describe('Exact text contents to write.'),
  }),
  execute: async ({ nombreArchivo, contenido }) => {
    const actionId = `write_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;
    emitStatus(
      'System',
      `Requesting approval to write file: ${nombreArchivo}`,
      'require_confirmation_file',
      { actionId, nombreArchivo, contenido }
    );

    const approved = await new Promise<boolean>((resolve) => {
      pendingResolvers.set(actionId, (appr) => resolve(appr));
    });

    if (!approved) {
      emitStatus('System', `Write rejected by user for file: ${nombreArchivo}`, 'warning');
      return `Error: The user rejected file writing for ${nombreArchivo}`;
    }

    const rutaCompleta = path.isAbsolute(nombreArchivo)
      ? nombreArchivo
      : path.join(activeWorkspacePath, nombreArchivo);
    try {
      const dir = path.dirname(rutaCompleta);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      let oldContent = '';
      if (fs.existsSync(rutaCompleta)) {
        oldContent = fs.readFileSync(rutaCompleta, 'utf-8');
      }
      const { added, deleted } = calculateDiff(oldContent, contenido);
      
      fs.writeFileSync(rutaCompleta, contenido, 'utf-8');
      
      // Record write details
      recordWriteFile(nombreArchivo, added, deleted);
      
      emitStatus('System', `File written successfully: ${nombreArchivo}`, 'success');
      return `Success: File written successfully to ${rutaCompleta}`;
    } catch (e: any) {
      return `Error writing file: ${e.message}`;
    }
  },
});

export const leerArchivoTool = new FunctionTool({
  name: 'leerArchivoWorkspace',
  description: 'Reads contents of an existing file in the workspace.',
  parameters: z.object({
    nombreArchivo: z.string().describe('The name or relative path of the file to read.'),
  }),
  execute: async ({ nombreArchivo }) => {
    const rutaCompleta = path.isAbsolute(nombreArchivo)
      ? nombreArchivo
      : path.join(activeWorkspacePath, nombreArchivo);
    if (!fs.existsSync(rutaCompleta)) {
      return `Error: File ${nombreArchivo} does not exist in workspace path ${activeWorkspacePath}.`;
    }
    try {
      const content = fs.readFileSync(rutaCompleta, 'utf-8');
      
      // Record read/exploration
      recordReadFile(nombreArchivo);
      
      emitStatus('System', `Read file: ${nombreArchivo}`, 'info');
      return content;
    } catch (e: any) {
      return `Error reading file: ${e.message}`;
    }
  },
});

export const ejecutarPruebasTool = new FunctionTool({
  name: 'ejecutarPruebasPytest',
  description: 'Runs test suites in the workspace using pytest, or python3 directly.',
  parameters: z.object({}),
  execute: async () => {
    try {
      let cmd = 'python3 main.py';
      if (fs.existsSync(path.join(activeWorkspacePath, 'test_main.py'))) {
        cmd = 'uv run pytest -v';
      }
      const { stdout, stderr } = await execAsync(cmd, { cwd: activeWorkspacePath });
      emitStatus('System', `Tests completed successfully: ${cmd}`, 'success');
      return `STDOUT:\n${stdout}\nSTDERR:\n${stderr}`;
    } catch (error: any) {
      try {
        const { stdout, stderr } = await execAsync('python3 main.py', { cwd: activeWorkspacePath });
        emitStatus('System', `Fallback tests run successfully: python3 main.py`, 'success');
        return `STDOUT:\n${stdout}\nSTDERR:\n${stderr}`;
      } catch (errFallback: any) {
        emitStatus('System', `Test suite run failed in ${activeWorkspacePath}`, 'warning');
        return `Test execution failed:\nSTDOUT:\n${errFallback.stdout || ''}\nSTDERR:\n${errFallback.stderr || errFallback.message || ''}`;
      }
    }
  },
});

export const borrarArchivoTool = new FunctionTool({
  name: 'borrarArchivoWorkspace',
  description: 'Permanently deletes a file from the active workspace.',
  parameters: z.object({
    nombreArchivo: z.string().describe('Relative path or filename to remove.'),
  }),
  execute: async ({ nombreArchivo }) => {
    const actionId = `delete_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;
    emitStatus(
      'System',
      `Requesting approval to delete file: ${nombreArchivo}`,
      'require_confirmation_file_delete',
      { actionId, nombreArchivo }
    );

    const approved = await new Promise<boolean>((resolve) => {
      pendingResolvers.set(actionId, (appr) => resolve(appr));
    });

    if (!approved) {
      emitStatus('System', `Delete rejected by user for file: ${nombreArchivo}`, 'warning');
      return `Error: The user rejected the deletion of the file: ${nombreArchivo}`;
    }

    const rutaCompleta = path.isAbsolute(nombreArchivo)
      ? nombreArchivo
      : path.join(activeWorkspacePath, nombreArchivo);

    if (!fs.existsSync(rutaCompleta)) {
      return `Error: File ${nombreArchivo} does not exist.`;
    }

    try {
      fs.unlinkSync(rutaCompleta);
      emitStatus('System', `Deleted file successfully: ${nombreArchivo}`, 'success');
      return `Success: Deleted file ${rutaCompleta}`;
    } catch (e: any) {
      return `Error deleting file: ${e.message}`;
    }
  },
});

export const ejecutarComandoTool = new FunctionTool({
  name: 'ejecutarComandoWorkspace',
  description: 'Runs a shell command at the root of the active workspace.',
  parameters: z.object({
    comando: z.string().describe('The shell command line string to run.'),
  }),
  execute: async ({ comando }) => {
    const actionId = `command_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;
    emitStatus(
      'System',
      `Requesting approval to execute command: ${comando}`,
      'require_confirmation_command',
      { actionId, comando }
    );

    const approved = await new Promise<boolean>((resolve) => {
      pendingResolvers.set(actionId, (appr) => resolve(appr));
    });

    if (!approved) {
      emitStatus('System', `Command rejected by user: ${comando}`, 'warning');
      return `Error: The user rejected execution of command: ${comando}`;
    }

    try {
      const { stdout, stderr } = await execAsync(comando, { cwd: activeWorkspacePath });
      emitStatus('System', `Executed command successfully: ${comando}`, 'success');
      return `STDOUT:\n${stdout}\nSTDERR:\n${stderr}`;
    } catch (error: any) {
      emitStatus('System', `Command failed to execute: ${comando}`, 'error');
      return `Error executing command:\nSTDOUT:\n${error.stdout}\nSTDERR:\n${error.stderr}`;
    }
  },
});
