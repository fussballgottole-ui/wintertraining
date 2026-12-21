import { useEffect } from 'react';
import { BottomNav } from './components/BottomNav';
import { TimerBar } from './components/TimerBar';
import { useRoute } from './router';
import { DayScreen } from './screens/DayScreen';
import { FinishScreen } from './screens/FinishScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { RulesScreen } from './screens/RulesScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { ShotsScreen } from './screens/ShotsScreen';
import { TestsScreen } from './screens/TestsScreen';
import { TimerScreen } from './screens/TimerScreen';
import { VisualizationTestScreen } from './screens/VisualizationTestScreen';
import { WeekScreen } from './screens/WeekScreen';
import { useStore } from './store/AppStore';
import { setSoundMode } from './store/sound';

export function App() {
  const route = useRoute();
  const soundMode = useStore().data.settings.soundMode ?? 'always';
  useEffect(() => setSoundMode(soundMode), [soundMode]);
  let screen;
  switch (route.name) {
    case 'today':
      screen = <DayScreen />;
      break;
    case 'day':
      screen = <DayScreen key={route.date} date={route.date} />;
      break;
    case 'shots':
      screen = <ShotsScreen key={`${route.date}-${route.exercise ?? ''}`} date={route.date} exerciseId={route.exercise} />;
      break;
    case 'finish':
      screen = <FinishScreen key={route.date} date={route.date} abort={route.abort} />;
      break;
    case 'week':
      screen = <WeekScreen week={route.week} />;
      break;
    case 'progress':
      screen = <ProgressScreen />;
      break;
    case 'tests':
      screen = <TestsScreen key={route.slot} slot={route.slot} />;
      break;
    case 'timer':
      screen = <TimerScreen key={route.tool ?? 'main'} tool={route.tool} />;
      break;
    case 'vistest':
      screen = <VisualizationTestScreen />;
      break;
    case 'settings':
      screen = <SettingsScreen />;
      break;
    case 'rules':
      screen = <RulesScreen section={route.section} />;
      break;
  }
  return (
    <div className="app">
      <main className="main">{screen}</main>
      <div className="dock">
        <TimerBar />
        <BottomNav route={route} />
      </div>
    </div>
  );
}
