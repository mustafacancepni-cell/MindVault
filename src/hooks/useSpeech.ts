import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

// WICHTIG: 'expo-speech-recognition' wird hier NIEMALS importiert oder per
// require() geladen. Das Paket fuehrt beim Import oben
//   requireNativeModule('ExpoSpeechRecognition')   aus
// und wirft in Expo Go sofort "Cannot find native module
// 'ExpoSpeechRecognition'" - der rote Bildschirm beim Oeffnen des Tabs.
// Metros lazy require() + try/catch faengt diesen nativen Fehler nicht zuverlaessig.
//
// Stattdessen fragen wir das native Modul direkt per
// requireOptionalNativeModule('ExpoSpeechRecognition') ab. Diese Funktion
// wirft NIEMALS - sie gibt schlicht null zurueck, wenn das Modul fehlt
// (Expo Go). So bleibt die Library komplett aus dem Bundle-Pfad des
// Neu-Tabs entfernt und kann beim Oeffnen des Tabs nicht crashen.
type PermissionResponseLike = { granted: boolean; status?: string };

type SpeechRecognitionNativeModule = {
  requestPermissionsAsync: () => Promise<PermissionResponseLike>;
  start: (options: {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
  }) => void;
  stop: () => void;
  abort: () => void;
  addListener: (
    eventName: 'result' | 'end' | 'error',
    listener: (event: any) => void
  ) => { remove: () => void };
};

export interface SpeechState {
  /** true, sobald der Mic-Button gedrueckt wurde und das native Modul fehlt */
  unavailable: boolean;
  isListening: boolean;
  transcript: string;
  start: () => Promise<void>;
  stop: () => void;
}

let cachedNativeModule: SpeechRecognitionNativeModule | null = null;
let nativeModuleChecked = false;

/**
 * Holt das native Modul 'ExpoSpeechRecognition' OPTIONAL (ohne Throw).
 * Gibt null zurueck, wenn es nicht existiert (z. B. Expo Go).
 * Wird erst beim Tippen aufs Mikrofon aufgerufen - nie beim App-Start.
 */
function getNativeSpeechModule(): SpeechRecognitionNativeModule | null {
  if (nativeModuleChecked) return cachedNativeModule;
  nativeModuleChecked = true;
  try {
    cachedNativeModule =
      requireOptionalNativeModule<SpeechRecognitionNativeModule>('ExpoSpeechRecognition') ?? null;
  } catch (e) {
    // requireOptionalNativeModule sollte nie werfen - sicher ist sicher.
    console.warn('ExpoSpeechRecognition konnte nicht geprueft werden:', e);
    cachedNativeModule = null;
  }
  return cachedNativeModule;
}

/**
 * Speech-to-Text-Hook mit echtem Expo-Go-Schutz.
 *
 * - 'expo-speech-recognition' wird weder importiert noch per require()
 *   geladen -> kein roter Bildschirm beim Oeffnen des Neu-Tabs in Expo Go.
 * - Das native Modul wird per requireOptionalNativeModule geprueft
 *   (gibt null zurueck statt zu werfen).
 * - Fehlt das Modul, kommt beim Tippen aufs Mikrofon ein Alert.
 * - In einem Development Build funktioniert die echte Spracherkennung
 *   ueber die native API (requestPermissionsAsync/start/stop/addListener).
 */
export function useSpeech(onTranscript?: (t: string) => void): SpeechState {
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const subscriptionsRef = useRef<Array<{ remove: () => void }>>([]);
  const callbackRef = useRef(onTranscript);
  callbackRef.current = onTranscript;

  useEffect(() => {
    return () => {
      subscriptionsRef.current.forEach((s) => {
        try {
          s.remove();
        } catch {
          // bereits entfernt - egal
        }
      });
      subscriptionsRef.current = [];
      try {
        cachedNativeModule?.stop();
      } catch {
        // Modul evtl. gar nicht vorhanden (Expo Go) - egal
      }
    };
  }, []);

  const start = async () => {
    const mod = getNativeSpeechModule();
    if (!mod) {
      setUnavailable(true);
      setIsListening(false);
      Alert.alert(
        'Spracherkennung nicht verfügbar',
        'Spracherkennung erfordert einen Development Build. Bitte tippe deinen Text ein.'
      );
      return;
    }

    try {
      const permission = await mod.requestPermissionsAsync();
      if (!permission.granted) {
        console.warn('Mikrofon-Berechtigung nicht erteilt:', permission);
        Alert.alert(
          'Mikrofon nötig',
          'Bitte erlaube den Mikrofonzugriff, um die Spracherkennung zu nutzen – oder tippe deinen Text einfach ein.'
        );
        return;
      }

      // Listener nur einmal registrieren (direkte native Modul-API,
      // kein Import des 'expo-speech-recognition'-Pakets noetig)
      if (subscriptionsRef.current.length === 0) {
        subscriptionsRef.current.push(
          mod.addListener('result', (event) => {
            const text = event.results[0]?.transcript ?? '';
            if (!text) return;
            setTranscript(text);
            callbackRef.current?.(text);
          }),
          mod.addListener('end', () => {
            setIsListening(false);
          }),
          mod.addListener('error', () => {
            setIsListening(false);
          })
        );
      }

      setIsListening(true);
      mod.start({
        lang: 'de-DE',
        interimResults: true,
        continuous: false,
      });
    } catch (e) {
      console.error('Spracherkennung konnte nicht gestartet werden:', e);
      setIsListening(false);
      Alert.alert(
        'Spracherkennung nicht verfügbar',
        'Spracherkennung erfordert einen Development Build. Bitte tippe deinen Text ein.'
      );
    }
  };

  const stop = () => {
    try {
      cachedNativeModule?.stop();
    } catch {
      // ignorieren - Modul evtl. nicht verfuegbar (Expo Go)
    }
    setIsListening(false);
  };

  return { unavailable, isListening, transcript, start, stop };
}
