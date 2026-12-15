import { afterEach, describe, expect, it, vi } from 'vitest';
import { partagerOuTelecharger } from './partage';

afterEach(() => vi.unstubAllGlobals());

describe('partagerOuTelecharger : feuille de partage', () => {
  it('ne partage que le fichier : un titre ou un texte ferait enregistrer un second fichier texte sur iPad', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { canShare: () => true, share });
    await partagerOuTelecharger(new Blob(['x'], { type: 'application/zip' }), 'Essai.cahier');
    expect(share).toHaveBeenCalledTimes(1);
    const arg = share.mock.calls[0][0] as Record<string, unknown>;
    expect(Object.keys(arg)).toEqual(['files']);
    expect((arg.files as File[])[0].name).toBe('Essai.cahier');
  });
});
