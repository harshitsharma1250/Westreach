import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import { ErrorBox, secondaryButton } from "../components/ui";
import CityPanel from "../features/economy/CityPanel";
import NationalBar from "../features/economy/NationalBar";
import InvestForm from "../features/investments/InvestForm";
import InvestmentList from "../features/investments/InvestmentList";
import HistoryChart from "../features/timeline/HistoryChart";
import TimeControls from "../features/timeline/TimeControls";
import WorldMap from "../features/world-map/WorldMap";
import type { History, World } from "../types";

export default function Home() {
  const [world, setWorld] = useState<World | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [advancing, setAdvancing] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [w, h] = await Promise.all([api.getWorld(), api.getHistory()]);
      setWorld(w); setHistory(h); setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : "Failed to load the world.");
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  async function advance(months: 1 | 12) {
    if (!world) return;
    setAdvancing(true); setActionError(null);
    try {
      await api.advance(months, world.date.step);
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : "Could not advance time.");
    } finally {
      await refresh();
      setAdvancing(false);
    }
  }

  if (!world || !history) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-stone-600">
        {loadError ? (<><ErrorBox message={loadError} /><button className={secondaryButton} onClick={refresh}>Retry</button></>) : "Loading Epoch…"}
      </div>
    );
  }

  const city = world.cities.find((c) => c.id === selectedId) ?? null;
  return (
    <div className="flex h-full flex-col">
      <NationalBar world={world} />
      {(actionError || loadError) && <div className="px-3 pt-2"><ErrorBox message={(actionError ?? loadError)!} onDismiss={() => { setActionError(null); setLoadError(null); }} /></div>}
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_340px]">
        <WorldMap world={world} selectedId={selectedId} onSelect={setSelectedId} />
        <aside className="overflow-y-auto border-l border-stone-300 bg-white">
          {city ? (
            <>
              <CityPanel city={city} world={world} />
              <InvestForm key={city.id} city={city} world={world} onDone={refresh} />
              <InvestmentList world={world} investments={history.investments.filter((i) => i.city_id === city.id)} />
            </>
          ) : (
            <div className="p-4 text-sm text-stone-600">
              <h2 className="mb-1 font-semibold text-stone-900">Select a settlement</h2>
              Click a city on the map to inspect it and allocate public funds to infrastructure, education, healthcare or industry.
            </div>
          )}
        </aside>
      </div>
      <div className="flex h-52 border-t border-stone-300 bg-white">
        <TimeControls world={world} busy={advancing} onAdvance={advance} />
        <HistoryChart history={history} world={world} city={city} />
      </div>
    </div>
  );
}
