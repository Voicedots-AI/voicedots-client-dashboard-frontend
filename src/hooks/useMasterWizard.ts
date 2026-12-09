import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { collegeApi } from '@/api/collegeApi';

export type MasterWizardState = 'checking' | 'enabled' | 'disabled';

const probes = new Map<string, Promise<boolean>>();

/** The server returns 404 for colleges that do not have the Master Wizard switched on. */
export function useMasterWizard(active: boolean): MasterWizardState {
  const { user } = useAuth();
  const key = user?.email || '';
  const [known, setKnown] = useState<{ key: string; enabled: boolean } | null>(null);
  useEffect(() => {
    if (!active || !key) return;
    let live = true;
    let probe = probes.get(key);
    if (!probe) {
      probe = collegeApi.get('master/structure').then(() => true, () => false);
      probes.set(key, probe);
    }
    void probe.then(enabled => { if (live) setKnown({ key, enabled }); });
    return () => { live = false; };
  }, [active, key]);
  if (!active) return 'disabled';
  if (!known || known.key !== key) return 'checking';
  return known.enabled ? 'enabled' : 'disabled';
}
