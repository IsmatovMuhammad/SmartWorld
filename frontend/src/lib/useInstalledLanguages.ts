import { useCallback, useEffect, useState } from 'react';
import { codeApi } from './api';
import { runsInBrowser } from './codeLanguages';

/** Why the server cannot run programs: it did not answer (often an old backend), or it has no languages. */
export type CodeRunnerProblem = 'noAnswer' | 'noLanguages';

export interface InstalledLanguages {
  /** Tells whether a language can be run now. Null while the server has not answered yet. */
  canRun: ((id: string) => boolean) | null;
  problem: CodeRunnerProblem | null;
  checking: boolean;
  /** Asks the server again, for example after it was restarted. */
  check: () => Promise<void>;
}

/** Asks the server which languages it can run. */
export function useInstalledLanguages(enabled: boolean): InstalledLanguages {
  const [installed, setInstalled] = useState<string[] | null>(null);
  const [problem, setProblem] = useState<CodeRunnerProblem | null>(null);
  const [checking, setChecking] = useState(false);

  const check = useCallback(async () => {
    setChecking(true);
    try {
      const ids = (await codeApi.languages()).filter((l) => l.installed).map((l) => l.id);
      setInstalled(ids);
      setProblem(ids.length > 0 ? null : 'noLanguages');
    } catch {
      // Without the server only the browser's own languages are left; the admin is told why.
      setInstalled([]);
      setProblem('noAnswer');
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) void check();
  }, [enabled, check]);

  return { canRun: installed && ((id) => runsInBrowser(id) || installed.includes(id)), problem, checking, check };
}
