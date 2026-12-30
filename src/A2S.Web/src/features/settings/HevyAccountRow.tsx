/**
 * You → Hevy → Account: a row saying whether Hevy is connected, opening a sheet to store, replace or remove their Hevy API key. The key is only ever sent to our
 * server (which encrypts it); the UI shows just its last four characters afterwards.
 */

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ListRow } from '@/components/ui/list-group';
import { Sheet } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { useHevy } from '@/contexts/HevyContext';

function keyStatus(isValidating: boolean, isValid: boolean | null): string {
  if (isValidating) return 'Checking…';
  if (isValid) return 'Connected';
  return isValid === false ? 'Invalid API key' : 'Saved, not checked yet';
}

export function HevyAccountRow() {
  const { isConfigured, isValidating, isValid } = useHevy();
  const [open, setOpen] = useState(false);
  const value = isConfigured ? keyStatus(isValidating, isValid) : 'Not connected';
  return (
    <>
      <ListRow
        label="Account"
        value={<span className={cn(isConfigured && isValid && 'text-success', isConfigured && isValid === false && 'text-destructive')}>{value}</span>}
        onClick={() => setOpen(true)}
      />
      {open && (
        <Sheet
          title="Hevy account"
          description="Connecting needs Hevy Pro. Your key is encrypted on our server and never shown again."
          onClose={() => setOpen(false)}
        >
          <HevyKeyForm />
        </Sheet>
      )}
    </>
  );
}

function HevyKeyForm() {
  const { isConfigured, keyLastFour, isValidating, isValid, setApiKey, clearApiKey } = useHevy();
  const [inputKey, setInputKey] = useState('');
  const [replacing, setReplacing] = useState(false);

  const showInput = !isConfigured || replacing;

  const handleSave = async () => {
    if (inputKey.trim()) {
      const success = await setApiKey(inputKey.trim());
      if (success) {
        setInputKey('');
        setReplacing(false);
      }
    }
  };

  const handleRemove = async () => {
    await clearApiKey();
    setInputKey('');
    setReplacing(false);
  };

  const statusLabel = keyStatus(isValidating, isValid);

  return (
    <div className="space-y-4">
        {isConfigured && (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
            <div
              className={`h-3 w-3 rounded-full ${isValid ? 'bg-success' : isValid === false ? 'bg-destructive' : 'bg-warning'}`}
              aria-hidden="true"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{statusLabel}</p>
              <p className="text-xs text-muted-foreground font-mono" data-testid="hevy-key-masked">
                {`••••••••${keyLastFour ?? ''}`}
              </p>
            </div>
          </div>
        )}

        {showInput && (
          <div className="space-y-2">
            <label htmlFor="hevy-api-key" className="text-sm font-medium">
              {isConfigured ? 'New API key' : 'API key'}
            </label>
            <Input
              id="hevy-api-key"
              type="password"
              autoComplete="off"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              placeholder="Paste your Hevy API key"
              disabled={isValidating}
            />
            <p className="text-xs text-muted-foreground">
              Get your API key from{' '}
              <a
                href="https://hevy.com/settings?developer"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline"
              >
                Hevy Settings
              </a>
            </p>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          {showInput && (
            <Button
              onClick={handleSave}
              disabled={!inputKey.trim() || isValidating}
              className="w-full min-h-11"
            >
              {isValidating ? 'Checking…' : isConfigured ? 'Save new key' : 'Connect Hevy'}
            </Button>
          )}
          {isConfigured && !replacing && (
            <Button variant="outline" onClick={() => setReplacing(true)} className="w-full min-h-11">
              Replace key
            </Button>
          )}
          {isConfigured && replacing && (
            <Button variant="ghost" onClick={() => { setReplacing(false); setInputKey(''); }} className="w-full min-h-11">
              Cancel
            </Button>
          )}
          {isConfigured && (
            <Button variant="destructive" onClick={handleRemove} className="w-full min-h-11">
              Remove key
            </Button>
          )}
        </div>
    </div>
  );
}
