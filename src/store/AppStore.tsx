import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppData, SessionLog, Settings, TestResult, VisualizationResult } from '../logic/model';
import { getPlanDay } from '../logic/schedule';
import type { ISODate } from '../logic/dates';
import { defaultPlan } from '../plan/plan';
import type { Plan, TestSlot } from '../plan/types';
import { emptyData, loadData, saveData } from './storage';

interface Store {
  data: AppData;
  plan: Plan;
  updateSettings: (patch: Partial<Settings>) => void;
  /** Ändert die Einheit eines Tages; legt sie bei Bedarf an. */
  updateLog: (date: ISODate, change: (log: SessionLog) => SessionLog) => void;
  deleteLog: (date: ISODate) => void;
  setTest: (slot: TestSlot, result: TestResult) => void;
  addVisualizationResult: (result: VisualizationResult) => void;
  deleteVisualizationResult: (id: string) => void;
  replaceData: (data: AppData) => void;
  resetAll: () => void;
  setCustomPlan: (plan: Plan | undefined) => void;
}

const StoreContext = createContext<Store | null>(null);

export function createLog(plan: Plan, settings: Settings, date: ISODate): SessionLog {
  const day = getPlanDay(plan, settings, date);
  if (day.status !== 'active') {
    throw new Error('Für diesen Tag gibt es keine Einheit im Plan.');
  }
  return {
    date,
    weekId: day.week.id,
    dayKey: day.dayKey,
    calendarWeek: day.calendarWeek,
    sessionTitle: day.session.title,
    sessionType: day.session.type,
    startedAt: new Date().toISOString(),
    doneSets: {},
    shots: [],
    journal: [],
  };
}

export function AppStoreProvider({ children, initialData }: { children: ReactNode; initialData?: AppData }) {
  const [data, setData] = useState<AppData>(() => initialData ?? loadData());

  useEffect(() => {
    saveData(data);
  }, [data]);

  const plan = data.customPlan ?? defaultPlan;

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  }, []);

  const updateLog = useCallback((date: ISODate, change: (log: SessionLog) => SessionLog) => {
    setData((d) => {
      const current = d.logs[date] ?? createLog(d.customPlan ?? defaultPlan, d.settings, date);
      return { ...d, logs: { ...d.logs, [date]: change(current) } };
    });
  }, []);

  const deleteLog = useCallback((date: ISODate) => {
    setData((d) => {
      const logs = { ...d.logs };
      delete logs[date];
      return { ...d, logs };
    });
  }, []);

  const setTest = useCallback((slot: TestSlot, result: TestResult) => {
    setData((d) => ({ ...d, tests: { ...d.tests, [slot]: result } }));
  }, []);

  const addVisualizationResult = useCallback((result: VisualizationResult) => {
    setData((d) => ({ ...d, visualizationResults: [...(d.visualizationResults ?? []), result] }));
  }, []);

  const deleteVisualizationResult = useCallback((id: string) => {
    setData((d) => ({ ...d, visualizationResults: (d.visualizationResults ?? []).filter((r) => r.id !== id) }));
  }, []);

  const replaceData = useCallback((next: AppData) => setData(next), []);
  const resetAll = useCallback(() => setData(emptyData()), []);
  const setCustomPlan = useCallback((p: Plan | undefined) => {
    setData((d) => {
      const next = { ...d };
      if (p) next.customPlan = p;
      else delete next.customPlan;
      return next;
    });
  }, []);

  const store = useMemo<Store>(
    () => ({
      data,
      plan,
      updateSettings,
      updateLog,
      deleteLog,
      setTest,
      addVisualizationResult,
      deleteVisualizationResult,
      replaceData,
      resetAll,
      setCustomPlan,
    }),
    [data, plan, updateSettings, updateLog, deleteLog, setTest, addVisualizationResult, deleteVisualizationResult, replaceData, resetAll, setCustomPlan],
  );

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore außerhalb von AppStoreProvider');
  return store;
}
