import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ReadyView } from './focus/ReadyView';
import { SessionView } from './focus/SessionView';
import { SetupPanel } from './focus/SetupPanel';
import { describeBlocking, describeSetup, lockLabel } from '@/lib/sessionView';
import { loadPresets, startPreset, type FocusPreset } from '@/lib/presets';
import {
  SessionMode,
  DeepFocusConfig,
  EnforcementLevel,
} from '@/lib/deepFocusTypes';

interface Sound {
  id: string;
  name: string;
  isBuiltIn: boolean;
  dataUrl?: string;
}

const builtInSounds: Sound[] = [
  { id: 'chime', name: 'Gentle Chime', isBuiltIn: true },
  { id: 'bell', name: 'Soft Bell', isBuiltIn: true },
  { id: 'ding', name: 'Quick Ding', isBuiltIn: true },
  { id: 'tone', name: 'Focus Tone', isBuiltIn: true },
  {
    id: 'dun-dun-dun-sound-effect-brass_8nFBccR.mp3',
    name: 'Dun Dun Dun',
    isBuiltIn: true,
  },
  { id: 'faaah.mp3', name: 'Faaah', isBuiltIn: true },
  { id: 'mac-quack.mp3', name: 'Mac Quack', isBuiltIn: true },
  {
    id: 'vine-boom-sound-effect_KT89XIq.mp3',
    name: 'Vine Boom',
    isBuiltIn: true,
  },
];

interface RandomFocusSoundProps {
  showOpenInTabButton?: boolean;
  launchesWindowOnStart?: boolean;
}

const RandomFocusSound = ({
  showOpenInTabButton,
  launchesWindowOnStart,
}: RandomFocusSoundProps) => {
  const [minMinutes, setMinMinutes] = useState(2);
  const [maxMinutes, setMaxMinutes] = useState(10);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedSound, setSelectedSound] = useState<string>('chime');
  const [customSounds, setCustomSounds] = useState<Sound[]>([]);
  const [timeUntilNextSound, setTimeUntilNextSound] = useState<number>(0);

  // Deep Focus Mode states
  const [sessionMode, setSessionMode] = useState<SessionMode>('FOCUS');
  const [enforcementLevel, setEnforcementLevel] = useState<EnforcementLevel>(0);
  const [emergencyLockEnabled, setEmergencyLockEnabled] = useState(false);
  const [emergencyLockDuration, setEmergencyLockDuration] = useState(5);
  const [task, setTask] = useState('');
  const [checkInsEnabled, setCheckInsEnabled] = useState(true);
  const [speakTask, setSpeakTask] = useState(true);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const isRunningRef = useRef(false);
  const timeUntilNextSoundRef = useRef(0);

  const navigate = useNavigate();
  const [showSetup, setShowSetup] = useState(false);
  // True while a START_TIMER is in flight: blocks double starts.
  const [starting, setStarting] = useState(false);
  const [presets, setPresets] = useState<FocusPreset[]>([]);
  const [blockedSites, setBlockedSites] = useState<{ url: string }[]>([]);
  // Until the first GET_STATE reply we don't know which screen to show.
  const [stateLoaded, setStateLoaded] = useState(false);
  // The running session as the background sees it (a preset may differ from the saved setup).
  const [session, setSession] = useState<{
    mode: SessionMode;
    maxMinutes: number;
    lockEndTime: number | null;
    task: string;
  }>({ mode: 'FOCUS', maxMinutes: 10, lockEndTime: null, task: '' });

  useEffect(() => {
    loadPresets()
      .then(setPresets)
      .catch((error) => console.error('Error loading presets:', error));
  }, []);

  // Re-read the blocklist when a session starts or stops (a preset can replace it).
  useEffect(() => {
    try {
      chrome.storage.local.get(
        ['blockedSites'],
        (result: { blockedSites?: { url: string }[] }) => {
          setBlockedSites(result?.blockedSites || []);
        },
      );
    } catch (error) {
      console.error('Error loading blocked sites:', error);
    }
  }, [isRunning]);

  // Load and persist settings
  useEffect(() => {
    const loadSettings = () => {
      try {
        chrome.storage.local.get(
          [
            'minMinutes',
            'maxMinutes',
            'selectedSound',
            'customSounds',
            'sessionMode',
            'enforcementLevel',
            'emergencyLockEnabled',
            'emergencyLockDuration',
            'currentTask',
            'checkInsEnabled',
            'speakTask',
          ],
          (result: any) => {
            if (typeof result.currentTask === 'string') setTask(result.currentTask);
            if (result.checkInsEnabled !== undefined) setCheckInsEnabled(result.checkInsEnabled);
            if (result.speakTask !== undefined) setSpeakTask(result.speakTask);
            if (result.minMinutes) setMinMinutes(result.minMinutes);
            if (result.maxMinutes) setMaxMinutes(result.maxMinutes);
            if (result.selectedSound) setSelectedSound(result.selectedSound);
            if (result.customSounds) setCustomSounds(result.customSounds);
            if (result.sessionMode) setSessionMode(result.sessionMode);
            if (result.enforcementLevel !== undefined)
              setEnforcementLevel(result.enforcementLevel);
            if (result.emergencyLockEnabled !== undefined)
              setEmergencyLockEnabled(result.emergencyLockEnabled);
            if (result.emergencyLockDuration)
              setEmergencyLockDuration(result.emergencyLockDuration);
          },
        );
      } catch (error) {
        console.error('Error loading settings:', error);
      }
    };

    loadSettings();
  }, []);

  // Save settings whenever they change
  useEffect(() => {
    try {
      chrome.storage.local.set({
        minMinutes,
        maxMinutes,
        selectedSound,
        customSounds,
        sessionMode,
        enforcementLevel,
        emergencyLockEnabled,
        emergencyLockDuration,
        checkInsEnabled,
        speakTask,
      });
    } catch (error) {
      console.error('Error saving settings:', error);
    }
  }, [
    minMinutes,
    maxMinutes,
    selectedSound,
    customSounds,
    sessionMode,
    enforcementLevel,
    emergencyLockEnabled,
    emergencyLockDuration,
    checkInsEnabled,
    speakTask,
  ]);

  // Poll background state to sync timer when switching pages
  useEffect(() => {
    let pollInterval: number | null = null;

    const pollBackgroundState = async () => {
      try {
        const response = await chrome.runtime.sendMessage({
          type: 'GET_STATE',
        });
        if (response) {
          // Sync running state
          if (response.isRunning !== isRunningRef.current) {
            isRunningRef.current = response.isRunning;
            setIsRunning(response.isRunning);
          }
          if (response.isPaused !== isPaused) {
            setIsPaused(response.isPaused);
          }
          // Always use background as source of truth for time remaining
          const timeRemaining = response.timeUntilNextSound || 0;
          timeUntilNextSoundRef.current = timeRemaining;
          setTimeUntilNextSound(timeRemaining);
          setSession({
            mode: response.sessionMode || 'FOCUS',
            maxMinutes: response.maxMinutes || 10,
            lockEndTime: response.emergencyLockActive
              ? (response.emergencyLockEndTime ?? null)
              : null,
            task: response.currentTask || '',
          });
        }
      } catch (error) {
        // Ignore messaging errors during polling
      } finally {
        setStateLoaded(true);
      }
    };

    // Poll every second to get accurate countdown from background
    pollInterval = window.setInterval(pollBackgroundState, 1000);

    // Initial poll
    pollBackgroundState();

    return () => {
      if (pollInterval !== null) {
        window.clearInterval(pollInterval);
      }
    };
  }, [isPaused, isRunning]);

  const sendMessage = async (
    action: string,
    payload?: Record<string, unknown>,
  ) => {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
        const response = await chrome.runtime.sendMessage({
          type: action,
          ...payload,
        });
        return response;
      }
    } catch (error) {
      console.error('Message error:', error);
      throw error;
    }
  };

  const handleStart = async () => {
    if (minMinutes >= maxMinutes) {
      alert('Min must be less than Max');
      return;
    }

    setIsPaused(false);

    // Prepare Deep Focus config if needed
    const deepFocusConfig: DeepFocusConfig | undefined =
      sessionMode === 'DEEP_FOCUS'
        ? {
            enforcementLevel: enforcementLevel,
            allowUnlock: true,
            penaltyMinutes: 5,
            maxUnlockAttempts: 3,
            emergencyLock: emergencyLockEnabled,
            emergencyLockDuration: emergencyLockDuration,
          }
        : undefined;

    // In popup: open dedicated small window and let that instance own the timers
    if (launchesWindowOnStart) {
      try {
        const url =
          typeof chrome !== 'undefined' && chrome.runtime?.getURL
            ? chrome.runtime.getURL('index.html')
            : '/index.html';

        if (typeof chrome !== 'undefined' && (chrome as any).windows) {
          (chrome as any).windows.create(
            {
              url: url + '?autostart=true',
              type: 'popup',
              width: 420,
              height: 520,
              focused: true,
            },
            (createdWindow: any) => {
              if (createdWindow?.id) {
                chrome.runtime.sendMessage({
                  type: 'REGISTER_FOCUS_WINDOW',
                  windowId: createdWindow.id,
                  width: 420,
                  height: 520,
                });
              }
            },
          );
        } else if (typeof chrome !== 'undefined' && (chrome as any).tabs) {
          (chrome as any).tabs.create({ url: url + '?autostart=true' });
        } else {
          window.open(
            url + '?autostart=true',
            '_blank',
            'width=420,height=520',
          );
        }

        isRunningRef.current = true;
        setIsRunning(true);
        await sendMessage('START_TIMER', {
          minMinutes,
          maxMinutes,
          selectedSound,
          customSounds,
          sessionMode,
          deepFocusConfig,
          task,
          checkInsEnabled,
          speakTask,
        });
      } catch (error) {
        console.error('Error opening focus window or starting timer:', error);
        alert('Failed to start session. Please try again.');
        isRunningRef.current = false;
        setIsRunning(false);
      }

      return;
    }

    // Switch screens only once the background has the session; flipping early let the
    // 1s state poll (answered before START_TIMER finished) bounce back to Ready.
    if (starting) return;
    setStarting(true);
    try {
      await sendMessage('START_TIMER', {
        minMinutes,
        maxMinutes,
        selectedSound,
        customSounds,
        sessionMode,
        deepFocusConfig,
      });
      isRunningRef.current = true;
      setIsRunning(true);
    } catch (error) {
      console.error('Error starting timer:', error);
      alert('Failed to start session. Please try again.');
    } finally {
      setStarting(false);
    }
  };

  const handleStop = async () => {
    // Ask the background first: it refuses while a Deep Focus lock
    // (emergency lock or tab-switch penalty) is running, and the UI
    // must not show "stopped" while the session and blocking continue.
    try {
      const response = await sendMessage('STOP_TIMER', { completed: true });
      if (response?.success === false) {
        alert(response.error || 'This session cannot be stopped yet.');
        return;
      }
    } catch (error) {
      console.error('Error stopping timer:', error);
      return;
    }

    isRunningRef.current = false;
    setIsRunning(false);
    setIsPaused(false);
    setTimeUntilNextSound(0);
    timeUntilNextSoundRef.current = 0;
  };

  const handlePause = async () => {
    if (!isRunning || isPaused) return;

    // Like Stop: the background refuses while a Deep Focus lock is running,
    // so only switch the UI to paused once it confirms.
    try {
      const response = await sendMessage('PAUSE_TIMER');
      if (response?.success === false) {
        alert(response.error || 'This session cannot be paused yet.');
        return;
      }
    } catch (error) {
      console.error('Error pausing timer:', error);
      return;
    }

    isRunningRef.current = false;
    setIsPaused(true);
  };

  const handleResume = async () => {
    if (!isRunning || !isPaused) return;
    isRunningRef.current = true;
    setIsPaused(false);
    try {
      await sendMessage('RESUME_TIMER');
    } catch (error) {
      console.error('Error resuming timer:', error);
    }
  };

  // Auto-start from URL parameter
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === 'true' && !isRunning) {
        handleStart();
      }
    }
  }, []);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const validTypes = ['audio/mpeg', 'audio/wav', 'audio/mp3', 'audio/x-wav'];
    if (!validTypes.includes(file.type)) {
      alert('Please upload a valid audio file (.mp3 or .wav)');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      const newSound: Sound = {
        id: `custom-${Date.now()}`,
        name: file.name.replace(/\.(mp3|wav)$/i, ''),
        isBuiltIn: false,
        dataUrl,
      };
      setCustomSounds((prev) => [...prev, newSound]);
      setSelectedSound(newSound.id);
    };
    reader.readAsDataURL(file);

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleStartPreset = async (preset: FocusPreset) => {
    if (starting) return;
    setStarting(true);
    try {
      await startPreset(preset, { task, checkInsEnabled, speakTask });
      isRunningRef.current = true;
      setIsRunning(true);
    } catch (error) {
      console.error('Error starting preset:', error);
      alert('Failed to start session. Please try again.');
    } finally {
      setStarting(false);
    }
  };

  const handlePreviewSound = async () => {
    try {
      // Send to background to ensure offscreen doc exists
      await chrome.runtime.sendMessage({
        type: 'PREVIEW_SOUND',
        payload: { selectedSound, customSounds },
      });
    } catch (e) {
      console.error('Preview sound failed:', e);
    }
  };

  const soundName =
    [...builtInSounds, ...customSounds].find((s) => s.id === selectedSound)
      ?.name ?? null;

  let screen;
  if (!stateLoaded) {
    screen = <div className='h-[340px]' aria-busy='true' />;
  } else if (isRunning) {
    screen = (
      <SessionView
        countdownMs={timeUntilNextSound}
        maxMinutes={session.maxMinutes}
        isPaused={isPaused}
        mode={session.mode}
        blocking={describeBlocking(blockedSites)}
        lock={lockLabel(session.lockEndTime, Date.now())}
        task={session.task}
        onPause={handlePause}
        onResume={handleResume}
        onStop={handleStop}
      />
    );
  } else if (showSetup) {
    screen = (
      <SetupPanel
        minMinutes={minMinutes}
        maxMinutes={maxMinutes}
        setMinMinutes={setMinMinutes}
        setMaxMinutes={setMaxMinutes}
        selectedSound={selectedSound}
        setSelectedSound={setSelectedSound}
        builtInSounds={builtInSounds}
        customSounds={customSounds}
        onPreviewSound={handlePreviewSound}
        fileInputRef={fileInputRef}
        onFileUpload={handleFileUpload}
        sessionMode={sessionMode}
        setSessionMode={setSessionMode}
        enforcementLevel={enforcementLevel}
        setEnforcementLevel={setEnforcementLevel}
        emergencyLockEnabled={emergencyLockEnabled}
        setEmergencyLockEnabled={setEmergencyLockEnabled}
        emergencyLockDuration={emergencyLockDuration}
        setEmergencyLockDuration={setEmergencyLockDuration}
        checkInsEnabled={checkInsEnabled}
        setCheckInsEnabled={setCheckInsEnabled}
        speakTask={speakTask}
        setSpeakTask={setSpeakTask}
        onDone={() => setShowSetup(false)}
      />
    );
  } else {
    screen = (
      <ReadyView
        summary={describeSetup({
          minMinutes,
          maxMinutes,
          soundName,
          mode: sessionMode,
          siteCount: blockedSites.length,
        })}
        presets={presets}
        starting={starting}
        task={task}
        onTaskChange={setTask}
        onStart={handleStart}
        onStartPreset={handleStartPreset}
        onChange={() => setShowSetup(true)}
        onSavePreset={() => navigate('/presets')}
        onAllPresets={() => navigate('/presets')}
      />
    );
  }

  return (
    <div className='w-full'>
      {screen}

      {showOpenInTabButton && (
        <div className='px-4 pb-4'>
          <button
            type='button'
            onClick={() => {
              try {
                const url =
                  typeof chrome !== 'undefined' && chrome.runtime?.getURL
                    ? chrome.runtime.getURL('index.html')
                    : '/';
                if (typeof chrome !== 'undefined' && (chrome as any).tabs) {
                  (chrome as any).tabs.create({ url });
                } else {
                  window.open(url, '_blank');
                }
              } catch (error) {
                console.error('Error opening focus tab:', error);
              }
            }}
            className='text-sm font-semibold underline decoration-2 underline-offset-4'
          >
            Open dedicated focus tab
          </button>
        </div>
      )}
    </div>
  );
};

export default RandomFocusSound;
