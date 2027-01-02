import { parseAccent, type AccentTheme } from '../data/visualPalette';
import { clearExplored, exploredPercent, loadExplored, markExplored } from '../data/progress';
import { CampusAmbience } from '../audio/ambience';
import type { SimulationPreset } from '../scene/authorizedCoord';
import { supportsImmersive, type ImmersiveMode } from '../scene/xrCapabilities';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, PLACES, getPlace, searchPlaces, type PlaceCategory } from '../data/places';
import { campusGraph, formatDistance, formatWalkTime } from '../navigation/graph';
import {
  OSM_ATTRIBUTION, OSM_CATEGORIES, buildRoadGraph, fetchOsmCampus, formatRouteTime,
  routeOnRoads, searchDirectory,
  type OsmCategory, type OsmData, type OsmPlace, type RouteMode, type Tags,
} from '../gis/osm';
import type {
  Bookmark, CampusScene, CameraMode, LayerToggles, QualityTier, SimulationTelemetry,
} from '../scene/CampusScene';
import {
  CAMPUS_MISSIONS, loadCompletedMissions, matchMissionIdsForPlace, saveCompletedMissions,
} from '../data/missions';
import { VEHICLE_SPECS } from '../simulation/vehicleSim';
import WalkHud from '../components/WalkHud';
import DriveHud from '../components/DriveHud';
import MissionsDrawer from '../components/MissionsDrawer';
import {
  CONFIDENCE_LABELS, PROTOTYPE_BADGE, buildingConfidence, placeConfidence,
  type ConfidenceRecord,
} from '../data/confidence';
import { webglAvailable } from './webgl';
import { GUIDED_TOUR } from '../tour/tour';
import Map2D, { drawOsmMap, fitView } from './Map2D';
import { decodeHash, encodeHash } from './hashLink';
import { AmbientSound } from './ambient';
import {
  ENVIRONMENT_ORDER, ENVIRONMENT_PRESETS, FOUR_ENVIRONMENTS, istNowPreset,
  type EnvironmentPresetId,
} from '../scene/environment';
import { directionsFromRoute, routeClimbM } from '../navigation/directions';
import { askAssistant, ASSISTANT_CHIPS, type AssistantReply } from '../ai/assistant';
import { THEMED_TOURS, encyclopediaFor } from '../tour/themed';
import LoadingOverlay from '../components/LoadingOverlay';
import MapControlCluster from '../components/MapControlCluster';
import MobileBottomNav, { type MobileTab } from '../components/MobileBottomNav';
import DirectionalPad from '../components/DirectionalPad';
import OnboardingTutorial, { isOnboardingDone } from '../components/OnboardingTutorial';
import GrandWelcome, { isWelcomeDone, type ExperienceId } from '../components/GrandWelcome';
import { canonicalDisplayName } from '../data/canonicalBuildings';
import { IconBuilding, IconCompass, IconMenu, IconSearch, IconSun, IconVolumeOff, IconVolumeOn } from '../components/Icons';
import { nextSheetSnap, sheetSnapFromDelta, type SheetSnap } from '../components/sheetSnap';
import { fetchCoimbatoreWeather, type LiveWeather } from '../services/weather';
import { compactLabel } from '../scene/labels';

/** Unified directory entry: real OSM place, or schematic fallback place. */
interface Entry {
  id: string;
  name: string;
  category: string;
  x: number;
  z: number;
  description?: string;
  tags?: Tags;
  refId?: string;
  height?: number;
  heightSource?: string;
  confidence?: ConfidenceRecord;
}

interface RouteState {
  points: [number, number][];
  distanceM: number;
  seconds: number;
  mode: RouteMode;
}

type DataStatus = 'loading' | 'real' | 'fallback';

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<CampusScene | null>(null);
  const osmRef = useRef<OsmData | null>(null);
  const [webglOk] = useState(() => webglAvailable());
  const [sceneError, setSceneError] = useState<string | null>(null);
  const [mode, setMode] = useState<CameraMode>('aerial');
  const [view, setView] = useState<'3d' | '2d'>('3d');
  const [lighting, setLighting] = useState<EnvironmentPresetId>('midday');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [selected, setSelected] = useState<Entry | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [grandWelcomeOpen, setGrandWelcomeOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [menuGroup, setMenuGroup] = useState<'root' | 'tours' | 'learning'>('root');
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [completedMissions, setCompletedMissions] = useState<string[]>(() => loadCompletedMissions());
  const [usedGreenVehicle, setUsedGreenVehicle] = useState(false);
  const [walkSprint, setWalkSprint] = useState(false);
  const [telemetry, setTelemetry] = useState<SimulationTelemetry>({
    mode: 'aerial', walkCamMode: 'over-shoulder', walkState: 'idle',
    driveCamMode: 'chase', vehicleType: 'electric-car',
    speedKmh: 0, gear: 'P', steerAngleDeg: 0, batteryPct: 92, isElectric: true,
    headingDeg: 0, paused: false, autoFollow: false, distanceKm: 0, nearestBuilding: null,
  });
  const [routeFrom, setRouteFrom] = useState('');
  const [routeTo, setRouteTo] = useState('');
  const [routeMode, setRouteMode] = useState<RouteMode>('walk');
  const [route, setRoute] = useState<RouteState | null>(null);
  const [routeMessage, setRouteMessage] = useState<string | null>(null);
  const [tour, setTour] = useState<{ index: number; playing: boolean } | null>(null);
  const [themedStops, setThemedStops] = useState<
    { entry: Entry; narration: string; bookmark: undefined }[] | null>(null);
  const [player, setPlayer] = useState({ x: 0, z: 48, headingDeg: 0 });
  const [osm, setOsm] = useState<OsmData | null>(null);
  const [dataStatus, setDataStatus] = useState<DataStatus>('loading');
  const [dataError, setDataError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [quality, setQuality] = useState<QualityTier>('medium');
  const [npcDensity, setNpcDensity] = useState(1);
  const [layers, setLayers] = useState<LayerToggles>({
    labels: true, trees: true, life: true, railway: true,
  });
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [bookmarkCaption, setBookmarkCaption] = useState<string | null>(null);
  const [arrival, setArrival] = useState<{ index: number; playing: boolean } | null>(null);
  const [compare, setCompare] = useState<Bookmark | null>(null);
  const [compareSplit, setCompareSplit] = useState(50);
  const [photoMode, setPhotoMode] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadProgress, setLoadProgress] = useState(15);
  const [loaderMounted, setLoaderMounted] = useState(true);
  const [weather, setWeather] = useState<LiveWeather | null>(null);
  const [soundVolume, setSoundVolume] = useState(0.5);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>(() =>
    typeof window !== 'undefined' && window.innerWidth <= 760 ? 'collapsed' : 'mid',
  );
  const [mobileTab, setMobileTab] = useState<MobileTab>('explore');
  const dragStartY = useRef<number | null>(null);
  const sheetDraggedRef = useRef(false);
  const ambientRef = useRef<AmbientSound | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantInput, setAssistantInput] = useState('');
  const [assistantLog, setAssistantLog] = useState<{ role: 'user' | 'assistant'; text: string; reply?: AssistantReply }[]>([]);
  const [voiceOut, setVoiceOut] = useState(false);
  const [listening, setListening] = useState(false);
  const [preferAccessible, setPreferAccessible] = useState(false);
  const [largeText, setLargeText] = useState(() => localStorage.getItem('av-large-text') === '1');
  const [accent, setAccent] = useState<AccentTheme>(() => parseAccent(localStorage.getItem('av-accent')));
  const [explored, setExplored] = useState<string[]>(() => loadExplored());
  const [vrLabel, setVrLabel] = useState('Saraswati Plaza (AB-1)');
  const [ecoLayer, setEcoLayer] = useState(false);
  const [electricOnly, setElectricOnly] = useState(false);
  const [trainSimOn, setTrainSimOn] = useState(true);
  const [windOn, setWindOn] = useState(true);
  const [simPreset, setSimPreset] = useState<SimulationPreset>('morning');
  const ambienceRef = useRef<CampusAmbience | null>(null);
  const [darkUi, setDarkUi] = useState(() => localStorage.getItem('av-dark-ui') === '1');
  const [favourites, setFavourites] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('av-favourites') ?? '[]') as string[]; } catch { return []; }
  });
  const [ortho, setOrtho] = useState(false);
  const [inclination, setInclination] = useState(0.84);
  const [compass, setCompass] = useState(0);
  const [recent, setRecent] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('av-recent') ?? '[]') as string[]; } catch { return []; }
  });
  const [correction, setCorrection] = useState('');
  const [corrections, setCorrections] = useState<{ place: string; note: string; at: string }[]>(() => {
    try { return JSON.parse(localStorage.getItem('av-corrections') ?? '[]'); } catch { return []; }
  });
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [tourTitle, setTourTitle] = useState('Guided tour');
  const [gateWalk, setGateWalk] = useState<string | null>(null);
  const [sceneReady, setSceneReady] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [xrOpen,setXrOpen]=useState(false);
  const [xrSupport,setXrSupport]=useState({ar:false,vr:false});
  const [xrActive,setXrActive]=useState<ImmersiveMode|null>(null);
  useEffect(()=>{
    if(!xrOpen) return;
    let active=true;
    void Promise.all([supportsImmersive('immersive-ar'),supportsImmersive('immersive-vr')])
      .then(([ar,vr])=>{if(active)setXrSupport({ar,vr});});
    return ()=>{active=false;};
  },[xrOpen]);
  const startXr=(mode:ImmersiveMode)=>{
    const scene=sceneRef.current;
    if(!scene || view!=='3d') {setNotice('Switch to 3D first.');return;}
    setXrActive(mode);
    void scene.enterImmersive(mode,()=>setXrActive(null)).catch(error=>{
      setXrActive(null);setNotice(error instanceof Error?error.message:'Unable to start immersive mode.');
    });
  };
  const hashApplied = useRef(false);

  const isReal = dataStatus === 'real' && osm !== null;

  const entries: Entry[] = useMemo(() => {
    if (isReal) {
      return osm.places.map((p) => {
        const building = osm.buildings.find((b) => b.id === p.refId);
        return {
          id: p.id, name: canonicalDisplayName(p.name), category: p.category, x: p.x, z: p.z,
          tags: p.tags, refId: p.refId,
          height: building?.height, heightSource: building?.heightSource,
          confidence: placeConfidence(p, building),
        };
      });
    }
    return PLACES.map((p) => ({
      id: p.id, name: canonicalDisplayName(p.name), category: p.category,
      x: p.position[0], z: p.position[1], description: p.description,
    }));
  }, [isReal, osm]);

  const results: Entry[] = useMemo(() => {
    if (isReal) {
      // Search against both raw OSM names AND canonical corrected display names (so e.g. both "Mythreyi" & "Maitheyi", "AARTC" & "Automative" match).
      const byId = new Map(entries.map((e) => [e.id, e]));
      const q = query.trim().toLowerCase();
      if (!q) {
        return searchDirectory(osm.places, '', category as OsmCategory | 'all')
          .map((p) => byId.get(p.id)!)
          .filter(Boolean);
      }
      const rawMatches = searchDirectory(osm.places, query, category as OsmCategory | 'all').map((p) => p.id);
      const seen = new Set(rawMatches);
      for (const e of entries) {
        if (seen.has(e.id)) continue;
        if (category !== 'all' && e.category !== category) continue;
        if (e.name.toLowerCase().includes(q)) {
          rawMatches.push(e.id);
          seen.add(e.id);
        }
      }
      return rawMatches.map((id) => byId.get(id)!).filter(Boolean);
    }
    const found = searchPlaces(query, category as PlaceCategory | 'all');
    const byId = new Map(entries.map((e) => [e.id, e]));
    return found.map((p) => byId.get(p.id)!).filter(Boolean);
  }, [isReal, osm, query, category, entries]);

  const graphs = useMemo(() => {
    if (!osm) return null;
    return {
      walk: buildRoadGraph(osm.roads, 'walk'),
      drive: buildRoadGraph(osm.roads, 'drive'),
    };
  }, [osm]);

  const focusEntry = useCallback((entry: Entry, fly = true) => {
    setSelected(entry);
    setExplored((prev) => markExplored(prev, entry.id));
    const matched = matchMissionIdsForPlace(entry.name);
    if (matched.length > 0) {
      setCompletedMissions((prev) => {
        const next = [...new Set([...prev, ...matched])];
        if (next.length !== prev.length) saveCompletedMissions(next);
        return next;
      });
    }
    setGateWalk(null);
    setRecent((prev) => {
      const next = [entry.id, ...prev.filter((id) => id !== entry.id)].slice(0, 6);
      localStorage.setItem('av-recent', JSON.stringify(next));
      return next;
    });
    const scene = sceneRef.current;
    if (!scene) return;
    if (osmRef.current) {
      scene.setSelectedPoint(entry.x, entry.z, entry.category === 'road' ? 34 : 26);
      if (fly) scene.focusPoint(entry.x, entry.z, entry.category === 'road' ? 320 : 190);
    } else {
      const place = getPlace(entry.id);
      if (place && fly) scene.focusPlace(place);
      else scene.setSelected(entry.id);
    }
  }, []);

  // Fetch real OSM geography (Overpass, mirror fallback, 24h cache).
  useEffect(() => {
    let cancelled = false;
    setDataStatus('loading');
    fetchOsmCampus()
      .then((data) => {
        if (cancelled) return;
        osmRef.current = data;
        setOsm(data);
        setDataStatus('real');
        setDataError(null);
        sceneRef.current?.setOsmData(data);
        setBookmarks(sceneRef.current?.bookmarks ?? []);
        const library = data.places.find((p) => /library/i.test(p.name)) ?? data.places[0];
        const hostel = data.places.find((p) => p.category === 'hostel');
        if (library) setRouteFrom(library.id);
        if (hostel) setRouteTo(hostel.id);
        else if (data.places[1]) setRouteTo(data.places[1].id);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setDataStatus('fallback');
        setDataError(err instanceof Error ? err.message : 'OpenStreetMap fetch failed');
        setRouteFrom('central-library');
        setRouteTo('academic-block-3');
        const lib = PLACES.find((p) => p.id === 'central-library')!;
        setSelected({
          id: lib.id, name: lib.name, category: lib.category,
          x: lib.position[0], z: lib.position[1], description: lib.description,
        });
      });
    return () => { cancelled = true; };
  }, [retryTick]);

  // 3D scene (lazy Three.js chunk).
  useEffect(() => {
    if (!webglOk || !mountRef.current) return;
    let scene: CampusScene | null = null;
    let cancelled = false;
    import('../scene/CampusScene')
      .then(({ CampusScene: SceneCtor }) => {
        if (cancelled || !mountRef.current) return;
        try {
          scene = new SceneCtor(mountRef.current, {
            onSelect: (id) => {
              const place = getPlace(id);
              if (place) {
                setSelected({
                  id: place.id, name: place.name, category: place.category,
                  x: place.position[0], z: place.position[1], description: place.description,
                });
                scene?.setSelected(id);
              }
            },
            onSelectBuilding: (buildingId) => {
              const data = osmRef.current;
              const building = data?.buildings.find((b) => b.id === buildingId);
              if (!building) return;
              setSelected({
                id: `building-${building.id}`,
                name: building.name ?? 'Unnamed building (OpenStreetMap)',
                category: building.category,
                x: building.centroid.x, z: building.centroid.z,
                tags: building.tags, refId: building.id,
                height: building.height, heightSource: building.heightSource,
                confidence: buildingConfidence(building),
              });
              scene?.setSelectedPoint(building.centroid.x, building.centroid.z, 30);
              setPanelOpen(true);
            },
            onPlayerMove: (x, z, headingDeg) =>
              setPlayer((prev) =>
                Math.abs(prev.x - x) + Math.abs(prev.z - z) > 0.4 || Math.abs(prev.headingDeg - headingDeg) > 4
                  ? { x, z, headingDeg }
                  : prev,
              ),
            onModeChange: (m) => setMode(m),
            onQualityAuto: (tier, fps) => {
              setQuality(tier);
              setNotice(`Auto quality: dropped to ${tier} (${fps} FPS) to keep it smooth.`);
            },
            onFootstep: (running) => {
              ambienceRef.current?.playFootstep(running);
            },
            onTelemetry: (t) => {
              setTelemetry(t);
              if (t.mode === 'drive' && (t.isElectric || t.vehicleType === 'bicycle') && t.speedKmh > 1) {
                setUsedGreenVehicle(true);
              }
              ambienceRef.current?.updateVehicleAudio(t.speedKmh, t.isElectric, t.mode === 'drive');
            },
            onInteractBuilding: (placeId) => {
              const found = osmRef.current?.places.find((p) => p.id === placeId);
              if (!found) return;
              setSelected({
                id: found.id, name: found.name, category: found.category,
                x: found.x, z: found.z, tags: found.tags, refId: found.refId,
              });
              setPanelOpen(true);
              const matched = matchMissionIdsForPlace(found.name);
              if (matched.length > 0) {
                setCompletedMissions((prev) => {
                  const next = [...new Set([...prev, ...matched])];
                  if (next.length !== prev.length) saveCompletedMissions(next);
                  return next;
                });
              }
            },
          });
          sceneRef.current = scene;
          setSceneReady((n) => n + 1);
          if (osmRef.current) {
            scene.setOsmData(osmRef.current);
            setBookmarks(scene.bookmarks);
          }
          else scene.setSelected('central-library');
        } catch (err) {
          setSceneError(err instanceof Error ? err.message : '3D scene failed to start.');
        }
      })
      .catch((err: unknown) =>
        setSceneError(err instanceof Error ? err.message : '3D scene failed to load.'),
      );
    return () => {
      cancelled = true;
      scene?.dispose();
      sceneRef.current = null;
    };
  }, [webglOk]);

  // Guided tour stops: real landmarks when available, schematic tour otherwise.
  const tourStops = useMemo(() => {
    if (!isReal) {
      return GUIDED_TOUR.map((s) => {
        const entry = entries.find((e) => e.id === s.placeId)!;
        return { entry, narration: s.narration, bookmark: undefined as Bookmark | undefined };
      }).filter((s) => s.entry);
    }
    const picks: Entry[] = [];
    const want: ((e: Entry) => boolean)[] = [
      (e) => /library/i.test(e.name),
      (e) => /academic block/i.test(e.name),
      (e) => e.category === 'hostel',
      (e) => e.category === 'food',
      (e) => /hall|auditorium/i.test(e.name),
      (e) => e.category === 'sports',
      (e) => e.category === 'academic' && !picks.includes(e),
      (e) => e.category === 'hostel' && !picks.includes(e),
    ];
    for (const w of want) {
      const found = entries.find((e) => w(e) && !picks.includes(e));
      if (found) picks.push(found);
    }
    const stops = picks.map((entry) => ({
      entry,
      narration: `${entry.name} — a real ${entry.category} location from OpenStreetMap data. Exterior only; no interiors are modelled.`,
      bookmark: undefined as Bookmark | undefined,
    }));
    // AB I photo-reference tour stops lead, with captions (R02/R03/R04).
    const ab1Entry = entries.find((e) => /academic block (1|i)\b|\bab ?1\b/i.test(e.name));
    if (ab1Entry && bookmarks.length) {
      const heroStops = bookmarks.map((bookmark) => ({
        entry: ab1Entry,
        narration: bookmark.caption,
        bookmark: bookmark as Bookmark | undefined,
      }));
      return [...heroStops, ...stops.filter((st) => st.entry !== ab1Entry)];
    }
    return stops;
  }, [isReal, entries, bookmarks]);

  const activeTourStops = themedStops ?? tourStops;
  useEffect(() => {
    if (!tour || !tour.playing || activeTourStops.length === 0) return;
    const timer = setTimeout(() => {
      if (tour.index < activeTourStops.length - 1) {
        const next = tour.index + 1;
        setTour({ index: next, playing: true });
        goTourStop(next);
      } else {
        setTour({ index: tour.index, playing: false });
      }
    }, 8000);
    return () => clearTimeout(timer);
  }, [tour, activeTourStops]); // eslint-disable-line react-hooks/exhaustive-deps

  const goTourStop = (index: number) => {
    const stop = activeTourStops[index];
    if (!stop) return;
    if (stop.bookmark) {
      setSelected(stop.entry);
      sceneRef.current?.focusBookmark(stop.bookmark);
      setBookmarkCaption(stop.bookmark.caption);
    } else {
      focusEntry(stop.entry);
    }
  };
  const startTour = () => {
    if (!tourStops.length) return;
    setThemedStops(null);
    setTourTitle('Guided tour');
    setView('3d');
    setTour({ index: 0, playing: true });
    goTourStop(0);
  };
  const tourGo = (index: number) => {
    const clamped = Math.max(0, Math.min(activeTourStops.length - 1, index));
    setTour((t) => ({ index: clamped, playing: t?.playing ?? false }));
    goTourStop(clamped);
  };

  const drawRoute = (fromId?: string, toId?: string) => {
    const from = entries.find((e) => e.id === (fromId ?? routeFrom));
    const to = entries.find((e) => e.id === (toId ?? routeTo));
    if (!from || !to || from.id === to.id) {
      setRoute(null);
      setRouteMessage('Choose two different places to plan a route.');
      sceneRef.current?.setRoute(null);
      return;
    }
    if (isReal && graphs) {
      const r = routeOnRoads(graphs[routeMode], { x: from.x, z: from.z }, { x: to.x, z: to.z }, routeMode, { preferAccessible });
      if (!r) {
        setRoute(null);
        setRouteMessage(
          `No connected ${routeMode === 'drive' ? 'drivable road' : 'walkable path'} route found in OpenStreetMap data between these places.`,
        );
        sceneRef.current?.setRoute(null);
        return;
      }
      setRoute(r);
      setRouteMessage(null);
      sceneRef.current?.setRoute(r.points);
      sceneRef.current?.focusPoint((from.x + to.x) / 2, (from.z + to.z) / 2,
        Math.max(260, Math.hypot(to.x - from.x, to.z - from.z) * 1.15));
      return;
    }
    const r = campusGraph.routeBetweenPlaces(from.id, to.id);
    if (!r) {
      setRoute(null);
      setRouteMessage('No verified route between these places in the schematic path network.');
      sceneRef.current?.setRoute(null);
      return;
    }
    setRoute({ points: r.points, distanceM: r.distanceM, seconds: r.walkSeconds, mode: 'walk' });
    setRouteMessage(null);
    sceneRef.current?.setRoute(r.points);
  };

  const clearRoute = () => {
    setRoute(null);
    setRouteMessage(null);
    sceneRef.current?.setRoute(null);
  };

  const toggleMode = (m: CameraMode) => {
    setView('3d');
    setMode(m);
    sceneRef.current?.setMode(m);
    if (m !== 'aerial') setPanelOpen(false);
  };

  const applyLighting = (next: EnvironmentPresetId) => {
    setLighting(next);
    sceneRef.current?.setLighting(next);
  };
  const toggleLighting = () => {
    const idx = ENVIRONMENT_ORDER.indexOf(lighting);
    applyLighting(ENVIRONMENT_ORDER[(idx + 1) % ENVIRONMENT_ORDER.length]);
  };

  const applyQuality = (tier: QualityTier) => {
    setQuality(tier);
    sceneRef.current?.setQuality(tier);
  };
  const applyDensity = (density: number) => {
    setNpcDensity(density);
    sceneRef.current?.setNpcDensity(density);
  };
  const applyLayers = (next: LayerToggles) => {
    setLayers(next);
    sceneRef.current?.setLayerToggles(next);
  };
  const goBookmark = (bookmark: Bookmark) => {
    setView('3d');
    setBookmarkCaption(bookmark.caption);
    sceneRef.current?.focusBookmark(bookmark);
  };


  // Fetch live Coimbatore weather (free, zero-key Open-Meteo; graceful offline fallback).
  useEffect(() => {
    let alive = true;
    void fetchCoimbatoreWeather().then((w) => { if (alive) setWeather(w); });
    const id = setInterval(() => {
      void fetchCoimbatoreWeather().then((w) => { if (alive) setWeather(w); });
    }, 600000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  // Honest milestone-driven loading progress (zero random/fabricated values).
  useEffect(() => {
    if (dataStatus !== 'loading') {
      setLoadProgress(100);
      const unmountTimer = setTimeout(() => setLoaderMounted(false), 480);
      return () => clearTimeout(unmountTimer);
    }
    setLoaderMounted(true);
    setLoadProgress(sceneReady > 0 ? 55 : 20);
  }, [dataStatus, retryTick, sceneReady]);

  // Grand Opening Flow: Loading -> Grand Welcome (first visit) -> Cinematic Arrival -> Onboarding.
  // Returning visitors (av-welcome-done === '1') enter the campus immediately.
  useEffect(() => {
    if (loaderMounted || dataStatus === 'loading') return;
    if (!isWelcomeDone()) {
      const t = setTimeout(() => setGrandWelcomeOpen(true), 120);
      return () => clearTimeout(t);
    }
    if (!isOnboardingDone()) {
      const t = setTimeout(() => setOnboardingOpen(true), 250);
      return () => clearTimeout(t);
    }
  }, [loaderMounted, dataStatus]);

  const handleGrandBegin = () => {
    setGrandWelcomeOpen(false);
    sceneRef.current?.triggerCinematicIntro();
    if (!isOnboardingDone()) {
      setTimeout(() => setOnboardingOpen(true), 900);
    }
  };
  const handleGrandSkip = () => {
    setGrandWelcomeOpen(false);
    sceneRef.current?.skipCinematicIntro();
  };
  const handleGrandExperience = (id: ExperienceId) => {
    setGrandWelcomeOpen(false);
    if (id === 'aerial') {
      toggleMode('aerial');
      sceneRef.current?.triggerCinematicIntro();
    } else if (id === 'walk') {
      toggleMode('walk');
    } else if (id === 'drive') {
      toggleMode('drive');
    } else if (id === 'tours') {
      startTour();
    } else if (id === 'xr') {
      setXrOpen(true);
    } else if (id === 'learning') {
      setOnboardingOpen(true);
    }
  };

  // Apply a shared hash link once data/bookmarks AND the lazy 3D scene are ready.
  useEffect(() => {
    if (hashApplied.current || dataStatus === 'loading' || !sceneRef.current) return;
    const target = decodeHash(window.location.hash);
    if (!target) { hashApplied.current = true; return; }
    if (target.kind === 'place') {
      const entry = entries.find((e) => e.id === target.id);
      if (entry) { focusEntry(entry); hashApplied.current = true; }
    } else if (target.kind === 'bookmark') {
      const bm = bookmarks.find((b) => b.id === target.id);
      if (bm) { goBookmark(bm); hashApplied.current = true; }
      else if (!isReal) hashApplied.current = true;
    } else {
      sceneRef.current.applyCameraHash(target.camera);
      hashApplied.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataStatus, entries, bookmarks, sceneReady]);

  const copyLink = async (hash: string, label: string) => {
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    try {
      await navigator.clipboard.writeText(url);
      setNotice(`Link copied — ${label}.`);
    } catch {
      setNotice(`Link ready in the address bar — ${label}.`);
    }
  };

  // Cinematic arrival: avenue -> statue -> AB I front.
  const arrivalStops = useMemo(() => {
    const crossing = bookmarks.find((b) => b.id === 'rail-crossing');
    const entrance = bookmarks.find((b) => b.id === 'main-entrance');
    const avenue = bookmarks.find((b) => b.id === 'palm-avenue');
    const front = bookmarks.find((b) => b.id === 'ab1-front');
    if (!front || !avenue) return [];
    const stops: { bookmark: Bookmark; caption: string; statue?: boolean }[] = [];
    if (crossing) {
      stops.push({
        bookmark: crossing,
        caption: 'South railway crossing & animated passenger train demonstration on the real OSM double track (illustrative timing).',
      });
    }
    if (entrance) {
      stops.push({
        bookmark: entrance,
        caption: 'Photo-inspired public campus welcome pavilion exterior (original GLB model, terracotta tiled roof — conceptual, non-security).',
      });
    }
    stops.push({
      bookmark: avenue,
      caption: 'Palm-lined approach avenue, trimmed hedges, and black-and-white kerbs leading toward AB-1.',
    });
    stops.push({
      bookmark: front,
      statue: true,
      caption: 'Saraswati statue on its lotus planter and fountain jets facing Academic Block 1.',
    });
    stops.push({
      bookmark: front,
      caption: 'Academic Block 1 front elevation — white central colonnade, glazed gallery, terracotta hipped roof, and finials.',
    });
    return stops;
  }, [bookmarks]);

  const goArrival = (index: number) => {
    const stop = arrivalStops[index];
    if (!stop) return;
    setView('3d');
    setBookmarkCaption(stop.caption);
    if (stop.statue && sceneRef.current?.statuePoint) {
      const sp = sceneRef.current.statuePoint;
      sceneRef.current.focusPoint(sp.x, sp.z, 62);
    } else {
      sceneRef.current?.focusBookmark(stop.bookmark);
    }
  };
  const startArrival = () => {
    if (!arrivalStops.length) {
      setNotice('Arrival tour needs the real map loaded first.');
      return;
    }
    setArrival({ index: 0, playing: true });
    goArrival(0);
  };
  useEffect(() => {
    if (!arrival?.playing) return;
    const timer = setTimeout(() => {
      if (arrival.index < arrivalStops.length - 1) {
        const next = arrival.index + 1;
        setArrival({ index: next, playing: true });
        goArrival(next);
      } else setArrival({ index: arrival.index, playing: false });
    }, 6500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrival, arrivalStops]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (moreOpen) setMoreOpen(false);
      else if (settingsOpen) setSettingsOpen(false);
      else if (helpOpen) setHelpOpen(false);
      else if (assistantOpen) setAssistantOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreOpen, settingsOpen, helpOpen, assistantOpen]);

  const toggleSound = () => {
    if (!ambientRef.current) ambientRef.current = new AmbientSound();
    if (soundOn) {
      ambientRef.current.stop();
      setSoundOn(false);
    } else {
      ambientRef.current.start();
      setSoundOn(true);
      setNotice('Ambient sound on — fountain and birds (procedural, no recordings).');
    }
  };

  const savePhoto = () => {
    const scene = sceneRef.current;
    if (!scene) return;
    const a = document.createElement('a');
    a.href = scene.capturePng();
    a.download = `amritaverse-${lighting}.png`;
    a.click();
    setNotice('Photo saved as PNG.');
  };

  const startThemedTour = (tourId: string) => {
    if (tourId === 'guided') { setTourTitle('Guided tour'); startTour(); return; }
    const themed = THEMED_TOURS.find((t) => t.id === tourId);
    if (!themed) { startTour(); return; }
    const stops: { entry: Entry; narration: string; bookmark: undefined }[] = [];
    for (const stop of themed.stops) {
      const entry = entries.find((e) =>
        !stops.some((x) => x.entry.id === e.id) &&
        (stop.match.test(e.name) || (stop.category !== undefined && e.category === stop.category)));
      if (entry) stops.push({ entry, narration: stop.narration, bookmark: undefined });
    }
    if (!stops.length) { setNotice('That tour needs the real map loaded first.'); return; }
    setTourTitle(`${themed.title} — ${themed.audience}`);
    setThemedStops(stops);
    setView('3d');
    setTour({ index: 0, playing: true });
    focusEntry(stops[0].entry);
  };

  const speak = (text: string, lang: string) => {
    if (!voiceOut || !('speechSynthesis' in window)) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'te' ? 'te-IN' : lang === 'ta' ? 'ta-IN' : 'en-IN';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  };

  const ask = (question: string) => {
    const q = question.trim();
    if (!q) return;
    const reply = askAssistant(q, {
      places: entries.map((e) => ({ id: e.id, name: e.name, category: e.category, aliases: [compactLabel(e.name)] })),
      isReal,
      fromId: routeFrom || null,
    });
    setAssistantLog((log) => [...log.slice(-11),
      { role: 'user', text: q }, { role: 'assistant', text: reply.text, reply }]);
    setAssistantInput('');
    speak(reply.text, reply.language);
    const action = reply.action;
    if (action.type === 'focus') {
      const entry = entries.find((e) => e.id === action.placeId);
      if (entry) { setView('3d'); focusEntry(entry); }
    } else if (action.type === 'route') {
      const gate = entries.find((e) => /main gate|entrance/i.test(e.name));
      const fromId = action.fromId ?? gate?.id ?? routeFrom;
      setRouteFrom(fromId);
      setRouteTo(action.toId);
      setRouteMode('walk');
      setView('3d');
      setPanelOpen(true);
      setTimeout(() => drawRoute(fromId, action.toId), 60);
    } else if (action.type === 'tour') {
      startThemedTour(action.tourId);
    } else if (action.type === 'list') {
      setCategory(action.category);
      setQuery('');
      setPanelOpen(true);
    } else if (action.type === 'mode') {
      toggleMode(action.mode);
    } else if (action.type === 'env') {
      applyLighting(action.env);
    }
  };

  const listen = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string; interimResults: boolean;
        onresult: ((e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
        onend: (() => void) | null; onerror: (() => void) | null; start: () => void;
      };
      webkitSpeechRecognition?: unknown;
    };
    const Ctor = w.SpeechRecognition ?? (w.webkitSpeechRecognition as typeof w.SpeechRecognition);
    if (!Ctor) {
      setNotice('Voice input is not supported in this browser — type your question instead.');
      return;
    }
    const rec = new Ctor();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => ask(e.results[0][0].transcript);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  };

  const toggleFavourite = (id: string) => {
    setFavourites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev].slice(0, 24);
      localStorage.setItem('av-favourites', JSON.stringify(next));
      return next;
    });
  };

  const walkFromGate = () => {
    if (!selected) return;
    const gate = entries.find((e) => /main gate|entrance/i.test(e.name));
    if (!gate) { setGateWalk('Main Gate is not in the loaded directory — walk time not verified.'); return; }
    if (gate.id === selected.id) { setGateWalk('You are at the Main Gate.'); return; }
    if (isReal && graphs) {
      const r = routeOnRoads(graphs.walk, { x: gate.x, z: gate.z }, { x: selected.x, z: selected.z }, 'walk', { preferAccessible });
      setGateWalk(r
        ? `${formatDistance(r.distanceM)} · ${formatRouteTime(r.seconds, 'walk')} from Main Gate along mapped paths.`
        : 'No connected walking route from Main Gate in OpenStreetMap data.');
    } else {
      setGateWalk('Walk time needs the real map loaded.');
    }
  };

  const exportCorrections = () => {
    const blob = new Blob([JSON.stringify({
      exportedAt: new Date().toISOString(),
      note: 'Student-submitted map corrections for AmritaVerse (moderation required before any map change).',
      corrections,
    }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'amritaverse-map-corrections.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const chips = isReal ? OSM_CATEGORIES : CATEGORIES;
  const counts = osm
    ? `${osm.buildings.length} buildings · ${osm.roads.length} roads · ${osm.places.length} named places · ` +
      `${osm.places.filter((p) => p.category === 'hostel').length} hostels`
    : '';

  useEffect(() => {
    sceneRef.current?.setLivingConfig({
      enabled: layers.life,
      pedDensity: npcDensity,
      vehDensity: npcDensity,
      electricOnly,
      preset: simPreset,
      nightLights: lighting === 'night' || lighting === 'sunset',
      windEnabled: windOn,
    });
    sceneRef.current?.setEcoVisible(ecoLayer);
    sceneRef.current?.setTrainEnabled(trainSimOn && layers.railway);
    sceneRef.current?.setWindEnabled(windOn);
  }, [layers.life, layers.railway, npcDensity, electricOnly, simPreset, lighting, windOn, ecoLayer, trainSimOn]);

  useEffect(() => {
    if (!soundOn) {
      ambienceRef.current?.update({ enabled: false });
      return;
    }
    ambienceRef.current ??= new CampusAmbience();
    ambienceRef.current.update({
      enabled: true,
      masterVolume: soundVolume,
      rain: lighting === 'rain' ? 0.85 : 0,
      birds: lighting === 'night' ? 0.08 : 0.55,
      wind: windOn ? 0.55 : 0.1,
      train: trainSimOn ? 0.38 : 0,
    }, { train: sceneRef.current?.getTrainDistanceToPlayer() ?? 200 });
  }, [soundOn, soundVolume, lighting, windOn, trainSimOn]);

  useEffect(() => () => { ambienceRef.current?.dispose(); }, []);

  return (
    <div data-accent={accent} data-mode={mode} className={`app${photoMode ? ' photo-mode-on' : ''}${darkUi ? ' dark-ui' : ''}${largeText ? ' large-text' : ''}${panelOpen ? ' panel-open' : ''}`}>
      {webglOk && !sceneError && (
        <div ref={mountRef} className="viewport" aria-label="3D campus view" />
      )}
      {view === '2d' && isReal ? (
        <Map2D
          data={osm}
          route={route?.points ?? null}
          selected={selected ? { x: selected.x, z: selected.z } : null}
          player={player}
          onPick={(place: OsmPlace) => {
            const entry = entries.find((e) => e.id === place.id);
            if (entry) focusEntry(entry, false);
            setPanelOpen(true);
          }}
        />
      ) : webglOk && !sceneError ? null : (
        <div className={`viewport fallback${panelOpen ? ' fallback-with-panel' : ''}`} role="alert">
          <div className="fallback-card">
            <span className="fallback-icon" aria-hidden="true"><IconCompass size={28} /></span>
            <h2>3D view unavailable</h2>
            <p>
              Your browser could not start WebGL{sceneError ? ` (${sceneError})` : ''}. The
              directory, search, route planner{isReal ? ' and interactive 2D map' : ' and minimap'} still work.
            </p>
            <div className="fallback-actions">
              {isReal && (
                <button type="button" className="primary" onClick={() => setView('2d')}>
                  Open 2D map
                </button>
              )}
              <button
                type="button"
                onClick={() => window.location.reload()}
              >
                Retry 3D
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="topbar">
        <div className="topbar-left">
          <div className="brand brand-lockup">
            <img src="icons/amritaverse-mark.svg" alt="" width="32" height="32" />
            <div className="brand-copy">
              <strong>AmritaVerse</strong>
              <span className="tagline">Explore Your Campus Beyond Reality</span>
            </div>
          </div>
          <button
            type="button"
            className={`panel-toggle topbar-search-btn${panelOpen ? ' active' : ''}`}
            onClick={() => setPanelOpen((v) => !v)}
            aria-expanded={panelOpen}
            aria-label={panelOpen ? 'Close campus search' : 'Open campus search'}
          >
            <IconSearch size={14} />
            <span>{panelOpen ? 'Close' : 'Search'}</span>
          </button>
        </div>

        <div className="topbar-center">
          <div className="segmented" role="group" aria-label="View">
            <button className={view === '3d' ? 'active' : ''} onClick={() => setView('3d')}>3D</button>
            <button
              className={view === '2d' ? 'active' : ''}
              onClick={() => setView('2d')}
              disabled={!isReal}
              title={isReal ? '2D street map' : '2D map needs real OSM data'}
            >
              2D
            </button>
          </div>
          <div className="segmented desktop-only-mode" role="group" aria-label="Camera mode">
            <button className={mode === 'aerial' ? 'active' : ''} onClick={() => toggleMode('aerial')}>Aerial</button>
            <button className={mode === 'walk' ? 'active' : ''} onClick={() => toggleMode('walk')}>Walk</button>
            <button className={mode === 'drive' ? 'active' : ''} onClick={() => toggleMode('drive')}>Drive</button>
          </div>
        </div>

        <div className="topbar-actions topbar-right">
          <span
            className="weather-chip desktop-only-env"
            title={weather ? `${weather.source === 'cache' ? 'Cached' : 'Live'} Coimbatore weather: ${weather.label}` : 'Weather unavailable offline'}
          >
            <IconSun size={14} />
            <span>{weather ? `${weather.tempC}°C` : '--'}</span>
          </span>
          <label className="env-picker desktop-only-env">
            <span className="sr-only">Environment mode</span>
            <select
              value={FOUR_ENVIRONMENTS.includes(lighting) ? lighting : 'midday'}
              onChange={(e) => applyLighting(e.target.value as EnvironmentPresetId)}
              aria-label="Environment mode"
            >
              {FOUR_ENVIRONMENTS.map((id) => (
                <option key={id} value={id}>{ENVIRONMENT_PRESETS[id].label}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="primary desktop-only-ai"
            onClick={() => setAssistantOpen((v) => !v)}
            aria-expanded={assistantOpen}
          >
            AI
          </button>
          <button
            type="button"
            className={`sound-btn desktop-only-sound${soundOn ? ' active' : ''}`}
            onClick={toggleSound}
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Mute ambient sound' : 'Enable ambient sound'}
            title={soundOn ? 'Sound ON — click to mute' : 'Sound OFF — click to enable'}
          >
            {soundOn ? <IconVolumeOn size={15} /> : <IconVolumeOff size={15} />}
          </button>
          <div className="more-menu-wrap">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              aria-label="Menu"
              className={moreOpen ? 'active' : ''}
            >
              <span className="desktop-more-label">Menu ▾</span>
              <span className="mobile-more-label"><IconMenu size={19} /></span>
            </button>
            {moreOpen && (
              <div className="more-menu card" role="menu" aria-label="Campus tools menu">
                {menuGroup === 'root' && (
                  <>
                    <button role="menuitem" onClick={() => setMenuGroup('tours')}>Campus Tours ▸</button>
                    <button role="menuitem" onClick={() => { setMissionsOpen((v) => !v); setMoreOpen(false); }}>
                      Campus Missions ({completedMissions.length}/{CAMPUS_MISSIONS.length})
                    </button>
                    <button role="menuitem" onClick={() => { setXrOpen(true); setMoreOpen(false); }}>AR / VR</button>
                    <button role="menuitem" onClick={() => setMenuGroup('learning')}>Learning Hub ▸</button>
                    <button role="menuitem" onClick={() => { setSettingsOpen((v) => !v); setMoreOpen(false); }}>Settings</button>
                    <button role="menuitem" onClick={() => { setHelpOpen((v) => !v); setMoreOpen(false); }}>Help &amp; About</button>
                  </>
                )}
                {menuGroup === 'tours' && (
                  <>
                    <button role="menuitem" className="menu-back" onClick={() => setMenuGroup('root')}>‹ Back</button>
                    <button role="menuitem" onClick={() => { startArrival(); setPanelOpen(false); setMoreOpen(false); setMenuGroup('root'); }}>Arrival tour</button>
                    <button role="menuitem" onClick={() => { startTour(); setMoreOpen(false); setMenuGroup('root'); }}>Guided tour</button>
                    <button role="menuitem" onClick={() => { sceneRef.current?.triggerCinematicIntro(); setMoreOpen(false); setMenuGroup('root'); }}>Replay cinematic arrival</button>
                    <select
                      value=""
                      aria-label="Themed tour"
                      onChange={(e) => { if (e.target.value) { startThemedTour(e.target.value); setMoreOpen(false); setMenuGroup('root'); } }}
                    >
                      <option value="">Themed tours…</option>
                      {THEMED_TOURS.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                    </select>
                  </>
                )}
                {menuGroup === 'learning' && (
                  <>
                    <button role="menuitem" className="menu-back" onClick={() => setMenuGroup('root')}>‹ Back</button>
                    <button role="menuitem" onClick={() => {
                      const bm = bookmarks[0];
                      if (bm) { setCompare(bm); goBookmark(bm); }
                      else setNotice('Photo compare needs the real map loaded first.');
                      setMoreOpen(false); setMenuGroup('root');
                    }}>Compare photo</button>
                    <button role="menuitem" onClick={() => { setWelcomeOpen(true); setMoreOpen(false); setMenuGroup('root'); }}>Welcome pavilion demo</button>
                    <button role="menuitem" onClick={() => { setOnboardingOpen(true); setMoreOpen(false); setMenuGroup('root'); }}>Replay tutorial</button>
                    <button role="menuitem" onClick={() => { setGrandWelcomeOpen(true); setMoreOpen(false); setMenuGroup('root'); }}>Replay welcome</button>
                    <button role="menuitem" onClick={() => { setPhotoMode(true); setMoreOpen(false); setMenuGroup('root'); }}>Photo mode</button>
                    <button role="menuitem" onClick={() => {
                      const cam = sceneRef.current?.getCameraHash();
                      if (cam) void copyLink(encodeHash({ kind: 'camera', camera: cam }), 'this camera view');
                      setMoreOpen(false); setMenuGroup('root');
                    }}>Share view</button>
                    <button role="menuitem" onClick={() => {
                      const preset = istNowPreset();
                      applyLighting(preset);
                      setNotice(`IST Now: ${ENVIRONMENT_PRESETS[preset].label} (illustrative time-of-day).`);
                      setMoreOpen(false); setMenuGroup('root');
                    }}>Match IST time</button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>


      {view === '3d' && (
        <div className="mobile-mode-strip" role="group" aria-label="Camera mode">
          <button className={mode === 'aerial' ? 'active' : ''} onClick={() => toggleMode('aerial')}>Aerial</button>
          <button className={mode === 'walk' ? 'active' : ''} onClick={() => toggleMode('walk')}>Walk</button>
          <button className={mode === 'drive' ? 'active' : ''} onClick={() => toggleMode('drive')}>Drive</button>
        </div>
      )}

      {view === '3d' && mode === 'aerial' && webglOk && !sceneError && (
        <MapControlCluster
          compass={compass}
          ortho={ortho}
          inclination={inclination}
          onZoomIn={() => sceneRef.current?.zoomBy(0.72)}
          onZoomOut={() => sceneRef.current?.zoomBy(1.38)}
          onReset={() => { sceneRef.current?.resetCamera(); setInclination(sceneRef.current?.inclination ?? 0.84); }}
          onCompass={() => { sceneRef.current?.resetCamera(); setCompass(sceneRef.current?.compassDeg ?? 0); }}
          onToggleOrtho={() => { const next = !ortho; setOrtho(next); sceneRef.current?.setOrthographic(next); }}
          onInclination={(v) => { setInclination(v); sceneRef.current?.setInclination(v); setCompass(sceneRef.current?.compassDeg ?? 0); }}
          onFullscreen={() => {
            if (document.fullscreenElement) void document.exitFullscreen?.();
            else void document.documentElement.requestFullscreen?.();
          }}
        />
      )}

      {loaderMounted && <LoadingOverlay progress={loadProgress} visible={dataStatus === 'loading'} />}
      {dataStatus === 'fallback' && (
        <p className="data-banner warn" role="alert">
          Could not reach OpenStreetMap{dataError ? ` (${dataError})` : ''} — showing the labelled
          schematic fallback.{' '}
          <button onClick={() => setRetryTick((t) => t + 1)}>Retry real map</button>
        </p>
      )}

      <div className="credits-wrap">
        <button
          type="button"
          className="credits-btn"
          aria-expanded={creditsOpen}
          aria-label="About AmritaVerse and attribution"
          onClick={() => setCreditsOpen((v) => !v)}
        >
          © Credits
        </button>
        {creditsOpen && (
          <div className="credits-popover card" role="dialog" aria-label="About AmritaVerse">
            <div className="about-brand">
              <img src="icons/amritaverse-mark.svg" width="38" height="38" alt="" />
              <div>
                <strong>AmritaVerse</strong>
                <span>Explore Your Campus Beyond Reality</span>
              </div>
            </div>
            <p className="about-developer">Designed &amp; Developed by <strong>Hemachandra Pinjala</strong></p>
            <p className="about-simulation">Independent student project. External road extensions &amp; traffic are simulated.</p>
            <p className="about-map-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{OSM_ATTRIBUTION}</a></p>
            <p className="about-source-credit">Architecture: © IDEA-Amrita/Amrita-3D-Map · Overture Maps. Weather: Open-Meteo.</p>
            <button type="button" onClick={() => { setCreditsOpen(false); setHelpOpen(true); }}>
              About &amp; Full Credits
            </button>
          </div>
        )}
      </div>
      {xrOpen && <section className="xr-panel card" role="dialog" aria-label="Immersive campus">
        <div className="xr-heading"><h2>Immersive campus</h2><button onClick={()=>setXrOpen(false)} aria-label="Close immersive panel">×</button></div>
        <p>Experimental WebXR experiences. Device and browser support varies.</p>
        <button disabled={!xrSupport.ar || !isReal || view!=='3d' || !!xrActive} onClick={()=>startXr('immersive-ar')}>AR tabletop {xrSupport.ar?'':'· unavailable'}</button>
        <p>Point the camera at a flat surface and tap to place a miniature mapped campus.</p>
        <button disabled={!xrSupport.vr || !isReal || view!=='3d' || !!xrActive} onClick={()=>startXr('immersive-vr')}>VR viewpoint {xrSupport.vr?'':'· unavailable'}</button>
        <p>Head-tracked ground-level view on compatible headsets. No locomotion in this preview.</p>
        {xrActive === 'immersive-ar' && (
          <div className="xr-controls" role="group" aria-label="AR tabletop controls">
            <button onClick={() => sceneRef.current?.setImmersiveTransform(-15, 0)}>Rotate -15°</button>
            <button onClick={() => sceneRef.current?.setImmersiveTransform(15, 0)}>Rotate +15°</button>
            <button onClick={() => sceneRef.current?.setImmersiveTransform(0, -0.2)}>Scale −</button>
            <button onClick={() => sceneRef.current?.setImmersiveTransform(0, 0.2)}>Scale +</button>
            <button onClick={() => sceneRef.current?.resetImmersivePlacement()}>Reset</button>
          </div>
        )}
        {xrActive === 'immersive-vr' && (
          <div className="xr-controls" role="group" aria-label="VR stationary viewpoints">
            <button onClick={() => { const l = sceneRef.current?.stepVrLandmark(-1); if (l) setVrLabel(l); }}>Prev view</button>
            <button onClick={() => { const l = sceneRef.current?.stepVrLandmark(1); if (l) setVrLabel(l); }}>Next view</button>
            <span className="xr-label">{vrLabel}</span>
          </div>
        )}
        {xrActive && <button onClick={()=>void sceneRef.current?.exitImmersive()}>Exit immersive session</button>}
        <button onClick={()=>{setXrOpen(false);setView('3d');toggleMode('walk');}}>Explore on screen instead</button>
      </section>}
      {notice && (
        <p className="notice" role="status">
          {notice} <button onClick={() => setNotice(null)} aria-label="Dismiss notice">×</button>
        </p>
      )}

      {bookmarkCaption && view === '3d' && !arrival && (
        <p className="bookmark-caption" role="status">
          {bookmarkCaption}{' '}
          <button onClick={() => setBookmarkCaption(null)} aria-label="Dismiss caption">×</button>
        </p>
      )}

      {settingsOpen && (
        <section className="settings card" aria-label="Performance and layer settings">
          <h2>Performance &amp; layers</h2>
          <label>
            Dashboard accent
            <select value={accent} onChange={(e)=>{
              const next=parseAccent(e.target.value);
              setAccent(next); localStorage.setItem('av-accent',next);
            }}>
              <option value="midnight">Midnight blue</option>
              <option value="jade">Jade explorer</option>
              <option value="violet">Violet horizon</option>
            </select>
          </label>
          <label>
            Quality
            <select
              value={quality}
              onChange={(e) => applyQuality(e.target.value as QualityTier)}
            >
              <option value="low">Low (no shadows, 1× pixels)</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="ultra">Ultra (4096 shadows)</option>
            </select>
          </label>
          <label>
            Campus life density: {npcDensity === 0 ? 'off' : `${Math.round(npcDensity * 100)}%`}
            <input
              type="range" min={0} max={2} step={0.25} value={npcDensity}
              onChange={(e) => applyDensity(Number(e.target.value))}
              aria-label="NPC density"
            />
          </label>
          <label>
            Ambient sound volume: {Math.round(soundVolume * 100)}%
            <input
              type="range" min={0} max={1} step={0.05} value={soundVolume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSoundVolume(v);
                ambientRef.current?.setVolume(v);
              }}
              aria-label="Ambient sound volume"
            />
          </label>
          <fieldset>
            <legend>Layers</legend>
            {([
              ['labels', 'Place labels'],
              ['trees', 'Trees & planting'],
              ['life', 'Students & vehicles (fictional)'],
              ['railway', 'Railway vignette (concept)'],
            ] as [keyof LayerToggles, string][]).map(([key, label]) => (
              <label key={key} className="check-row">
                <input
                  type="checkbox"
                  checked={layers[key]}
                  onChange={(e) => applyLayers({ ...layers, [key]: e.target.checked })}
                />
                {label}
              </label>
            ))}
          </fieldset>
          {bookmarks.length > 0 && (
            <>
              <h3>Camera bookmarks</h3>
              <div className="row wrap">
                {bookmarks.map((b) => (
                  <button key={b.id} onClick={() => goBookmark(b)}>{b.label}</button>
                ))}
              </div>
            </>
          )}
          <fieldset>
            <legend>Living Campus &amp; Eco (simulated)</legend>
            <label>
              Daily activity preset
              <select value={simPreset} onChange={(e) => setSimPreset(e.target.value as SimulationPreset)}>
                <option value="morning">Morning rush (simulated)</option>
                <option value="afternoon">Afternoon classes (simulated)</option>
                <option value="evening">Evening stroll (simulated)</option>
                <option value="night">Quiet night (simulated)</option>
              </select>
            </label>
            <label className="check-row">
              <input type="checkbox" checked={ecoLayer} onChange={(e) => setEcoLayer(e.target.checked)} />
              Eco Campus layer (solar &amp; EV concepts)
            </label>
            <label className="check-row">
              <input type="checkbox" checked={electricOnly} onChange={(e) => setElectricOnly(e.target.checked)} />
              Highlight electric shuttles (eco-teal)
            </label>
            <label className="check-row">
              <input type="checkbox" checked={trainSimOn} onChange={(e) => setTrainSimOn(e.target.checked)} />
              Outside passenger train (simulation)
            </label>
            <label className="check-row">
              <input type="checkbox" checked={windOn} onChange={(e) => setWindOn(e.target.checked)} />
              Wind animation (palms &amp; ambience)
            </label>
          </fieldset>
          <fieldset>
            <legend>Interface</legend>
            <label className="check-row">
              <input type="checkbox" checked={largeText} onChange={(e) => {
                setLargeText(e.target.checked);
                localStorage.setItem('av-large-text', e.target.checked ? '1' : '0');
              }} />
              Large text
            </label>
            <label className="check-row">
              <input type="checkbox" checked={darkUi} onChange={(e) => {
                setDarkUi(e.target.checked);
                localStorage.setItem('av-dark-ui', e.target.checked ? '1' : '0');
              }} />
              Dark interface
            </label>
            <div className="row wrap">
              <button onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else void document.documentElement.requestFullscreen?.();
              }}>
                Full-screen
              </button>
              <button onClick={() => setAnalyticsOpen((v) => !v)} aria-expanded={analyticsOpen}>
                Synthetic analytics
              </button>
            </div>
            {analyticsOpen && (
              <p className="analytics-note">
                Synthetic demo only — simulated agents: {Math.round(38 * npcDensity)} students,
                {' '}{Math.round(15 * npcDensity)} vehicles (seeded). No real movement is tracked;
                these numbers describe the simulation, not the campus.
              </p>
            )}
          </fieldset>
          <button onClick={() => setExplored(clearExplored())}>
            Reset exploration progress ({explored.filter((id) => entries.some((e) => e.id === id)).length}/{entries.length} · {exploredPercent(explored.filter((id) => entries.some((e) => e.id === id)).length, entries.length)}%)
          </button>
          <button onClick={() => setSettingsOpen(false)}>Close settings</button>
        </section>
      )}

      {welcomeOpen && <WelcomeDemo onClose={() => setWelcomeOpen(false)} />}

      {assistantOpen && (
        <section className="assistant card" aria-label="Campus Assistant">
          <div className="tour-head">
            <strong>Campus Assistant</strong>
            <button onClick={() => setAssistantOpen(false)} aria-label="Close assistant">×</button>
          </div>
          <p className="assistant-note">
            On-device, source-linked assistant (English · తెలుగు · தமிழ்). It searches the
            campus directory and cites sources — no hosted LLM, and it says so when
            something is not verified.
          </p>
          <div className="assistant-log" aria-live="polite">
            {assistantLog.length === 0 && (
              <p className="empty">Ask where a building is, or tap a suggestion below.</p>
            )}
            {assistantLog.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'chat user' : 'chat assistant-msg'}>
                <p>{m.text}</p>
                {m.reply && m.reply.citations.length > 0 && (
                  <small>Source: {m.reply.citations.join('; ')} · confidence: {m.reply.confidence}</small>
                )}
              </div>
            ))}
          </div>
          <div className="assistant-chips" role="group" aria-label="Quick campus questions">
            {ASSISTANT_CHIPS.map((chip) => (
              <button key={chip} type="button" className="chip" onClick={() => ask(chip)}>{chip}</button>
            ))}
          </div>
          <form
            className="assistant-form"
            onSubmit={(e) => { e.preventDefault(); ask(assistantInput); }}
          >
            <input
              value={assistantInput}
              onChange={(e) => setAssistantInput(e.target.value)}
              placeholder="Where is AB III? / AB3 ఎక్కడ? / நூலகம் எங்கே?"
              aria-label="Ask the campus assistant"
            />
            <button type="button" onClick={listen} aria-pressed={listening}>
              {listening ? 'Listening…' : 'Voice'}
            </button>
            <button className="primary" type="submit">Ask</button>
          </form>
          <label className="check-row">
            <input type="checkbox" checked={voiceOut} onChange={(e) => setVoiceOut(e.target.checked)} />
            Speak answers (off by default)
          </label>
        </section>
      )}

      {helpOpen && (
        <section className="help card help-modal" aria-label="About AmritaVerse, Developer and Controls">
          <div className="tour-head">
            <h2>About AmritaVerse</h2>
            <button type="button" onClick={() => setHelpOpen(false)} aria-label="Close help">×</button>
          </div>
          <div className="help-dev-card">
            <div className="about-brand">
              <img src="icons/amritaverse-mark.svg" width="44" height="44" alt="" />
              <div>
                <strong>AmritaVerse</strong>
                <span>Explore Your Campus Beyond Reality</span>
              </div>
            </div>
            <p className="hud-eyebrow">Designed &amp; Developed by</p>
            <strong>Hemachandra Pinjala</strong>
            <small>B.Tech Computer Science &amp; Engineering · Amrita Vishwa Vidyapeetham · 2024–2028</small>
            <p>
              An interactive campus digital twin for exploration, navigation, immersive simulations and AR/VR learning. Development began on 20 December 2026.
            </p>
            <div className="help-links">
              <a href="https://github.com/hemu1196/AmritaVerse" target="_blank" rel="noreferrer">GitHub Repository</a>
              <a href="https://amritaverse.vercel.app/" target="_blank" rel="noreferrer">Live Website</a>
            </div>
          </div>
          <details className="about-section">
            <summary>How to explore</summary>
            <ul>
              <li><b>Aerial:</b> drag to orbit, scroll/pinch to zoom, D-pad or Shift-drag to pan.</li>
              <li><b>Walk:</b> WASD / arrows, Shift run, C camera (1P / OTS / Orbit), E inspect, Space jump.</li>
              <li><b>Drive:</b> W/S gas &amp; brake/reverse, A/D steer, Space park, C camera, R reset.</li>
              <li><b>2D map:</b> drag to pan, scroll/pinch to zoom, tap a pin to inspect it.</li>
            </ul>
          </details>
          <p className="help-credits">Independent student project. Traffic, pedestrians and train movements are simulated, not live tracking.</p>
          <p className="help-credits"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{OSM_ATTRIBUTION}</a></p>
          <details className="about-section">
            <summary>Full credits &amp; licenses</summary>
            <p className="help-credits">
              Application code © Hemachandra Pinjala. Campus architecture: © IDEA-Amrita/Amrita-3D-Map (authorized integration; upstream repository has no LICENSE file).
              Map data: {OSM_ATTRIBUTION} · Overture Maps. Weather: Open-Meteo.
            </p>
            <p className="help-credits">{PROTOTYPE_BADGE}{isReal ? ` Loaded ${counts} (${osm.sourceKind === 'cache' ? 'cached' : osm.sourceKind === 'snapshot' ? 'offline snapshot' : 'live Overpass'}).` : ''}</p>
          </details>
          <div className="row wrap">
            <button type="button" onClick={() => { setHelpOpen(false); setGrandWelcomeOpen(true); }}>Replay Welcome</button>
            <button type="button" onClick={() => { setHelpOpen(false); sceneRef.current?.triggerCinematicIntro(); }}>Replay Cinematic Arrival</button>
            <button type="button" className="primary" onClick={() => { setHelpOpen(false); setOnboardingOpen(true); }}>Replay Tutorial</button>
          </div>
        </section>
      )}

      {panelOpen && (
        <aside className={`panel card sheet-${sheetSnap}`}>
          <button
            type="button"
            className="sheet-handle-btn"
            aria-label={`Explorer panel (${sheetSnap}) — tap or drag to resize`}
            onClick={() => {
              if (sheetDraggedRef.current) { sheetDraggedRef.current = false; return; }
              setSheetSnap((s) => nextSheetSnap(s));
            }}
            onPointerDown={(e) => {
              dragStartY.current = e.clientY;
              sheetDraggedRef.current = false;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={(e) => {
              if (dragStartY.current !== null) {
                const dy = e.clientY - dragStartY.current;
                dragStartY.current = null;
                if (Math.abs(dy) >= 40) {
                  sheetDraggedRef.current = true;
                  e.preventDefault();
                  setSheetSnap((s) => sheetSnapFromDelta(s, dy, 40));
                }
              }
            }}
          >
            <span className="sheet-grab-bar" aria-hidden="true" />
          </button>
          <div className="panel-head">
            <label className="search-label" htmlFor="place-search">Explore Campus</label>
            <button type="button" className="panel-close-btn" onClick={() => setPanelOpen(false)} aria-label="Close explore panel">×</button>
          </div>
          <input
            id="place-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search buildings, hostels, canteens…"
          />
          <div className="chips" role="group" aria-label="Category filter">
            {chips.filter((c) => ['all', 'academic', 'hostel', 'food', 'sports'].includes(c.id)).map((c) => (
              <button
                key={c.id}
                className={category === c.id ? 'chip active' : 'chip'}
                onClick={() => setCategory(c.id)}
              >
                {c.label}
              </button>
            ))}
            {chips.some((c) => !['all', 'academic', 'hostel', 'food', 'sports'].includes(c.id)) && (
              <select
                className="chip-more-select"
                aria-label="More categories"
                value={['all', 'academic', 'hostel', 'food', 'sports'].includes(category) ? '' : category}
                onChange={(e) => setCategory(e.target.value || 'all')}
              >
                <option value="">More…</option>
                {chips.filter((c) => !['all', 'academic', 'hostel', 'food', 'sports'].includes(c.id)).map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            )}
          </div>

          {(favourites.length > 0 || recent.length > 0) && (
            <div className="saved-places">
              {favourites.length > 0 && (
                <>
                  <h3>★ Favourites</h3>
                  <div className="chips">
                    {favourites.map((id) => {
                      const e = entries.find((x) => x.id === id);
                      return e ? (
                        <button key={id} className="chip" onClick={() => focusEntry(e)}>{e.name}</button>
                      ) : null;
                    })}
                  </div>
                </>
              )}
              {recent.length > 0 && (
                <>
                  <h3>Recent</h3>
                  <div className="chips">
                    {recent.map((id) => {
                      const e = entries.find((x) => x.id === id);
                      return e ? (
                        <button key={id} className="chip" onClick={() => focusEntry(e)}>{e.name}</button>
                      ) : null;
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          <ul className="results">
            {results.slice(0, 140).map((e) => {
              const isAb1 = /academic block\s*(1|i)\b|\bab[\s-]?1\b/i.test(e.name);
              const fromEntry = routeFrom ? entries.find((x) => x.id === routeFrom) : null;
              const distM = fromEntry && fromEntry.id !== e.id
                ? Math.round(Math.hypot(e.x - fromEntry.x, e.z - fromEntry.z))
                : null;
              return (
                <li key={e.id}>
                  <button
                    className={selected?.id === e.id ? 'result active bldg-card' : 'result bldg-card'}
                    onClick={() => focusEntry(e)}
                  >
                    <span className="bldg-thumb" aria-hidden="true">
                      {isAb1 ? (
                        <img src="images/loading-hero-wide.webp" alt="" />
                      ) : (
                        <IconBuilding size={18} />
                      )}
                    </span>
                    <span className="bldg-meta">
                      <span className="bldg-title">{e.name}</span>
                      <span className="bldg-sub">
                        {compactLabel(e.name) !== e.name && (
                          <span className="bldg-id">{compactLabel(e.name)}</span>
                        )}
                        <span className="bldg-cat">{e.category}</span>
                        {distM !== null && (
                          <span className="bldg-dist">{distM >= 1000 ? `${(distM / 1000).toFixed(2)} km` : `${distM} m`}</span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
            {results.length > 140 && (
              <li className="empty">Showing first 140 of {results.length} — refine your search.</li>
            )}
            {results.length === 0 && <li className="empty">No places match “{query}”.</li>}
          </ul>

          {selected && (
            <article className="place-card" aria-label={`About ${selected.name}`}>
              {/academic block\s*(1|i)\b|\bab[\s-]?1\b/i.test(selected.name) && (
                <img className="place-hero-photo" src="images/loading-hero-wide.webp" alt={selected.name} />
              )}
              <div className="place-card-head">
                <h2>{selected.name}</h2>
                <button type="button" className="panel-close-btn" onClick={() => setSelected(null)} aria-label="Close building details">×</button>
              </div>
              <p className="place-desc">
                {selected.description ??
                  encyclopediaFor({
                    name: selected.name, category: selected.category,
                    tags: selected.tags, height: selected.height,
                    heightSource: selected.heightSource,
                  }).whatsInside}
              </p>
              <div className="row wrap">
                <button type="button" className="primary" onClick={() => { setRouteTo(selected.id); drawRoute(routeFrom, selected.id); }}>
                  Directions
                </button>
                <button type="button" onClick={() => focusEntry(selected, true)}>
                  Explore
                </button>
                <button
                  type="button"
                  onClick={() => toggleFavourite(selected.id)}
                  aria-pressed={favourites.includes(selected.id)}
                >
                  {favourites.includes(selected.id) ? '★ Favorited' : '☆ Favorite'}
                </button>
              </div>
              <details className="about-model">
                <summary>About This Model</summary>
                <dl>
                  <div><dt>Category</dt><dd>{selected.category}</dd></div>
                  {selected.confidence && (
                    <>
                      <div><dt>Footprint</dt><dd>{CONFIDENCE_LABELS[selected.confidence.footprint]}</dd></div>
                      <div><dt>Facade</dt><dd>{CONFIDENCE_LABELS[selected.confidence.facade]}</dd></div>
                      <div><dt>Height status</dt><dd>{CONFIDENCE_LABELS[selected.confidence.height]}</dd></div>
                      {selected.confidence.photoRefs.length > 0 && (
                        <div><dt>Photo refs</dt><dd>{selected.confidence.photoRefs.join(', ')}</dd></div>
                      )}
                      <div><dt>Provenance</dt><dd>{selected.confidence.note}</dd></div>
                    </>
                  )}
                  {selected.height !== undefined && (
                    <div><dt>Height</dt><dd>~{Math.round(selected.height)} m ({selected.heightSource})</dd></div>
                  )}
                  <div>
                    <dt>Walk time</dt>
                    <dd>{gateWalk ?? <button type="button" onClick={walkFromGate}>From Main Gate</button>}</dd>
                  </div>
                  {isReal && (
                    <div>
                      <dt>Source</dt>
                      <dd>{OSM_ATTRIBUTION}{selected.refId ? ` · ${selected.refId}` : ''}</dd>
                    </div>
                  )}
                </dl>
              </details>
            </article>
          )}

          <section className="route-box" aria-label="Route planner">
            <h2>Route planner{isReal ? ' (real roads)' : ''}</h2>
            <div className="segmented" role="group" aria-label="Route mode">
              <button className={routeMode === 'walk' ? 'active' : ''} onClick={() => setRouteMode('walk')}>
                Walk
              </button>
              <button
                className={routeMode === 'drive' ? 'active' : ''}
                onClick={() => setRouteMode('drive')}
                disabled={!isReal}
                title={isReal ? 'Drive route (no footways)' : 'Drive routing needs real road data'}
              >
                Drive
              </button>
            </div>
            <label>
              From
              <select value={routeFrom} onChange={(e) => setRouteFrom(e.target.value)}>
                {entries.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </label>
            <label>
              To
              <select value={routeTo} onChange={(e) => setRouteTo(e.target.value)}>
                {entries.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </label>
            <label className="check-row">
              <input
                type="checkbox" checked={preferAccessible}
                onChange={(e) => setPreferAccessible(e.target.checked)}
              />
              Prefer main / paved paths (accessibility preference — step-free status not verified)
            </label>
            <div className="row">
              <button className="primary" onClick={() => drawRoute()}>Draw route</button>
              <button onClick={clearRoute} disabled={!route && !routeMessage}>Clear</button>
            </div>
            {route && (
              <p className="route-summary" role="status">
                {formatDistance(route.distanceM)} ·{' '}
                {isReal ? formatRouteTime(route.seconds, route.mode) : formatWalkTime(route.seconds)}{' '}
                {isReal ? `along real ${route.mode === 'drive' ? 'drivable roads' : 'paths & roads'}` : '(schematic)'}
              </p>
            )}
            {routeMessage && <p className="route-error" role="alert">{routeMessage}</p>}
            {route && (
              <ol className="directions" aria-label="Turn-by-turn directions">
                {directionsFromRoute(
                  route.points,
                  entries.find((e) => e.id === routeTo)?.name ?? 'your destination',
                ).map((step, i) => (
                  <li key={i}>{step.instruction}</li>
                ))}
                <li className="directions-note">
                  Climb: {routeClimbM() === null ? 'not verified (no elevation profile)' : `${routeClimbM()} m`}
                  {preferAccessible ? ' · main/paved preference applied; step-free unknown' : ''}
                </li>
              </ol>
            )}
          </section>

          {isReal ? (
            <RealMinimap
              data={osm}
              route={route?.points ?? null}
              player={player}
              selected={selected ? { x: selected.x, z: selected.z } : null}
              onPick={(place) => {
                const entry = entries.find((e) => e.id === place.id);
                if (entry) focusEntry(entry);
              }}
            />
          ) : (
            <SchematicMinimap
              route={route?.points ?? null}
              player={player}
              selectedId={selected?.id ?? null}
              onPick={(id) => {
                const entry = entries.find((e) => e.id === id);
                if (entry) focusEntry(entry);
              }}
            />
          )}

          <section className="corrections" aria-label="Suggest a map correction">
            <h2>Suggest a correction</h2>
            <p>
              Student-submitted corrections are stored only on this device and
              exported as JSON for moderation — nothing changes on the map
              automatically.
            </p>
            <textarea
              value={correction}
              onChange={(e) => setCorrection(e.target.value)}
              placeholder={selected ? `What's wrong about ${selected.name}?` : 'Select a place, then describe the correction…'}
              aria-label="Map correction note"
              rows={3}
            />
            <div className="row wrap">
              <button
                disabled={!correction.trim()}
                onClick={() => {
                  const next = [...corrections, {
                    place: selected?.name ?? 'General',
                    note: correction.trim(),
                    at: new Date().toISOString(),
                  }];
                  setCorrections(next);
                  localStorage.setItem('av-corrections', JSON.stringify(next));
                  setCorrection('');
                  setNotice('Correction saved on this device for moderation export.');
                }}
              >
                Save correction
              </button>
              <button onClick={exportCorrections} disabled={corrections.length === 0}>
                Export JSON ({corrections.length})
              </button>
            </div>
          </section>
        </aside>
      )}


      {arrival && arrivalStops[arrival.index] && (
        <section className="tour card arrival" aria-label="Cinematic arrival tour">
          <div className="tour-head">
            <strong>Arrival tour (demo)</strong>
            <span>{arrival.index + 1} / {arrivalStops.length}</span>
          </div>
          <p>{arrivalStops[arrival.index].caption}</p>
          <div className="row wrap">
            <button
              onClick={() => {
                const prev = Math.max(0, arrival.index - 1);
                setArrival({ index: prev, playing: arrival.playing });
                goArrival(prev);
              }}
              disabled={arrival.index === 0}
            >
              Prev
            </button>
            {arrival.playing ? (
              <button className="primary" onClick={() => setArrival({ ...arrival, playing: false })}>Pause</button>
            ) : (
              <button className="primary" onClick={() => setArrival({ ...arrival, playing: true })}>Resume</button>
            )}
            <button
              onClick={() => {
                const next = Math.min(arrivalStops.length - 1, arrival.index + 1);
                setArrival({ index: next, playing: arrival.playing });
                goArrival(next);
              }}
              disabled={arrival.index === arrivalStops.length - 1}
            >
              Next
            </button>
            <button onClick={() => { setArrival(null); setBookmarkCaption(null); }}>Exit</button>
          </div>
        </section>
      )}

      {compare && (
        <section className="compare" aria-label="Photo comparison">
          <div className="compare-photo" style={{ width: `${compareSplit}%` }}>
            <img src={`${import.meta.env.BASE_URL}${compare.photo}`} alt={`Reference photo for ${compare.label}`} />
          </div>
          <div className="compare-bar card">
            <strong>{compare.label}</strong>
            <span>Your photo (left) vs live 3D (right). Confidence: photo-referenced approximation — Hem approves resemblance.</span>
            <input
              type="range" min={0} max={100} value={compareSplit}
              onChange={(e) => setCompareSplit(Number(e.target.value))}
              aria-label="Comparison slider"
            />
            <div className="row wrap">
              {bookmarks.map((b) => (
                <button
                  key={b.id}
                  className={compare.id === b.id ? 'primary' : ''}
                  onClick={() => { setCompare(b); goBookmark(b); }}
                >
                  {b.label}
                </button>
              ))}
              <button onClick={() => setCompare(null)}>Close compare</button>
            </div>
            <small>Reference photos © Hemachandra Pinjala, used in his own prototype.</small>
          </div>
        </section>
      )}

      {photoMode && (
        <div className="photo-mode" role="dialog" aria-label="Photo mode">
          <div className="photo-controls card">
            <strong>Photo mode</strong>
            <span>Time: {lighting}</span>
            <button onClick={toggleLighting}>Change time</button>
            <button className="primary" onClick={savePhoto}>Save PNG</button>
            <button onClick={() => setPhotoMode(false)}>Exit</button>
          </div>
        </div>
      )}

      {tour && activeTourStops[tour.index] && (
        <section className="tour card" aria-label="Guided tour">
          <div className="tour-head">
            <strong>{tourTitle}</strong>
            <span>{tour.index + 1} / {activeTourStops.length} — {activeTourStops[tour.index].entry.name}</span>
          </div>
          <p>{activeTourStops[tour.index].narration}</p>
          <div className="row wrap">
            <button onClick={() => tourGo(tour.index - 1)} disabled={tour.index === 0}>Previous</button>
            {tour.playing ? (
              <button className="primary" onClick={() => setTour({ ...tour, playing: false })}>Pause</button>
            ) : (
              <button className="primary" onClick={() => setTour({ ...tour, playing: true })}>Resume</button>
            )}
            <button onClick={() => tourGo(tour.index + 1)} disabled={tour.index === activeTourStops.length - 1}>Next</button>
            <button onClick={() => { setTour(null); setThemedStops(null); }}>Exit tour</button>
          </div>
        </section>
      )}

      {mode === 'walk' && view === '3d' && webglOk && !sceneError && (
        <>
          <Joystick onMove={(x, y, sprint) => sceneRef.current?.setTouchMove(x, y, sprint || walkSprint)} />
          <WalkHud
            destinationName={routeTo ? (entries.find((e) => e.id === routeTo)?.name ?? null) : null}
            distanceM={route?.distanceM ?? null}
            etaText={route ? formatRouteTime(route.seconds, 'walk') : null}
            compassDeg={telemetry.headingDeg}
            walkCamMode={telemetry.walkCamMode}
            sprint={walkSprint}
            paused={telemetry.paused}
            nearestBuilding={telemetry.nearestBuilding}
            onCycleCam={() => sceneRef.current?.cycleWalkCamera()}
            onToggleSprint={() => {
              const next = !walkSprint;
              setWalkSprint(next);
              sceneRef.current?.setTouchMove(0, 0, next);
            }}
            onInteract={(placeId) => {
              const found = entries.find((e) => e.id === placeId);
              if (found) focusEntry(found, false);
              setPanelOpen(true);
            }}
            onTogglePause={() => sceneRef.current?.setSimPaused(!telemetry.paused)}
            onReset={() => sceneRef.current?.resetWalk()}
            onExit={() => toggleMode('aerial')}
            onJump={() => sceneRef.current?.jump()}
          />
        </>
      )}

      {mode === 'drive' && view === '3d' && webglOk && !sceneError && (
        <DriveHud
          speedKmh={telemetry.speedKmh}
          gear={telemetry.gear}
          steerAngleDeg={telemetry.steerAngleDeg}
          batteryPct={telemetry.batteryPct}
          isElectric={telemetry.isElectric}
          vehicleType={telemetry.vehicleType}
          driveCamMode={telemetry.driveCamMode}
          compassDeg={telemetry.headingDeg}
          paused={telemetry.paused}
          autoFollow={telemetry.autoFollow}
          hasRoute={Boolean(route && route.points.length >= 2)}
          destinationName={routeTo ? (entries.find((e) => e.id === routeTo)?.name ?? null) : null}
          distanceKm={telemetry.distanceKm}
          onSelectVehicle={(type) => {
            sceneRef.current?.setVehicleType(type);
            if (VEHICLE_SPECS[type].isElectric || type === 'bicycle') setUsedGreenVehicle(true);
          }}
          onSelectGear={(gear) => sceneRef.current?.setDriveGear(gear)}
          onCycleCam={() => sceneRef.current?.cycleDriveCamera()}
          onDriveInput={(patch) => sceneRef.current?.setDriveInput(patch)}
          onToggleAutoFollow={() => sceneRef.current?.setDriveAutoFollow(!telemetry.autoFollow)}
          onTogglePause={() => sceneRef.current?.setSimPaused(!telemetry.paused)}
          onReset={() => sceneRef.current?.resetDrive()}
          onExit={() => toggleMode('aerial')}
        />
      )}

      <MissionsDrawer
        open={missionsOpen}
        completedIds={completedMissions}
        usedGreenVehicle={usedGreenVehicle}
        onClose={() => setMissionsOpen(false)}
        onLocateMission={(missionId) => {
          const m = CAMPUS_MISSIONS.find((x) => x.id === missionId);
          if (!m) return;
          const match = entries.find((e) => m.match.test(e.name));
          if (match) {
            setView('3d');
            focusEntry(match, true);
            setMissionsOpen(false);
          } else {
            setNotice(`“${m.title}” is not in the currently loaded offline list.`);
          }
        }}
        onReset={() => {
          setCompletedMissions([]);
          setUsedGreenVehicle(false);
          saveCompletedMissions([]);
        }}
      />

      {mode === 'aerial' && view === '3d' && webglOk && !sceneError && !photoMode && !arrival && !tour && !compare && !helpOpen && !settingsOpen && !missionsOpen && !creditsOpen && !assistantOpen && !xrOpen && (
        <div className="dpad-wrap">
          <DirectionalPad
            compass={compass}
            onMove={(dx, dy) => sceneRef.current?.moveFourWay(dx, dy)}
            onReset={() => {
              sceneRef.current?.resetCamera();
              setCompass(sceneRef.current?.compassDeg ?? 0);
            }}
          />
        </div>
      )}

      <GrandWelcome
        open={grandWelcomeOpen}
        onBegin={handleGrandBegin}
        onSkip={handleGrandSkip}
        onSelectExperience={handleGrandExperience}
      />

      <OnboardingTutorial open={onboardingOpen} onFinish={() => setOnboardingOpen(false)} />

      <MobileBottomNav
        activeTab={mobileTab}
        onSelect={(tab) => {
          setMobileTab(tab);
          if (tab === 'explore') {
            setAssistantOpen(false);
            setPanelOpen(true);
            setSheetSnap((s) => (s === 'collapsed' ? 'mid' : s));
          } else if (tab === 'routes') {
            setAssistantOpen(false);
            setPanelOpen(true);
            setSheetSnap('expanded');
            setTimeout(() => document.querySelector('.route-box')?.scrollIntoView({ behavior: 'smooth' }), 80);
          } else if (tab === 'tours') {
            setAssistantOpen(false);
            setSheetSnap('collapsed');
            startTour();
          } else if (tab === 'ai') {
            setSheetSnap('collapsed');
            setAssistantOpen((v) => {
              const next = !v;
              if (next) setPanelOpen(false);
              else setPanelOpen(true);
              return next;
            });
          }
        }}
      />
    </div>
  );
}

/**
 * Fictional welcome / check-in demo (Master Prompt §02). Illustrative only:
 * no camera, no biometrics, no real IDs, no access-control integration.
 */
function WelcomeDemo({ onClose }: { onClose: () => void }) {
  const [role, setRole] = useState<'student' | 'visitor' | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const reset = () => {
    setRole(null);
    setResult(null);
  };
  return (
    <section className="welcome card" role="dialog" aria-modal="true" aria-label="Illustrative welcome check-in demo">
      <h2>Welcome to AmritaVerse</h2>
      <p className="welcome-label">Illustrative check-in — not real access control.</p>
      <p>
        This is a fictional demo inside a student prototype. It does not grant
        campus entry, does not use a camera or biometrics, and never asks for
        a real student ID.
      </p>
      {!role && (
        <div className="row wrap" role="group" aria-label="Choose a fictional role">
          <button className="primary" onClick={() => setRole('student')}>I am a student (demo)</button>
          <button className="primary" onClick={() => setRole('visitor')}>I am a visitor (demo)</button>
        </div>
      )}
      {role && !result && (
        <>
          <div className="demo-pass" aria-label="Fictional demo pass">
            <strong>DEMO PASS</strong>
            <span>{role === 'student' ? 'Fictional Student' : 'Fictional Visitor'}</span>
            <span>AmritaVerse prototype · no real identity</span>
            <span className="demo-code" aria-hidden="true">▦ ▦ ▦</span>
          </div>
          <button
            className="primary"
            onClick={() =>
              setResult(
                role === 'student'
                  ? 'Simulated result: demo pass recognised. Enjoy exploring the virtual campus!'
                  : 'Simulated result: demo visitor pass issued. Enjoy the guided tour!',
              )
            }
          >
            Simulate check-in
          </button>
        </>
      )}
      {result && <p className="route-summary" role="status">{result}</p>}
      <div className="row wrap">
        <button onClick={reset}>Reset Demo</button>
        <button onClick={onClose}>Close</button>
      </div>
    </section>
  );
}


function Joystick({ onMove }: { onMove: (x: number, y: number, sprint: boolean) => void }) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [run, setRun] = useState(false);
  const active = useRef<number | null>(null);
  const vec = useRef({ x: 0, y: 0 });

  const update = (clientX: number, clientY: number) => {
    const rect = baseRef.current!.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = (clientX - cx) / (rect.width / 2);
    let dy = (clientY - cy) / (rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    vec.current = { x: dx, y: dy };
    setKnob({ x: dx * 34, y: dy * 34 });
    onMove(dx, dy, run);
  };
  const end = () => {
    active.current = null;
    vec.current = { x: 0, y: 0 };
    setKnob({ x: 0, y: 0 });
    onMove(0, 0, run);
  };

  return (
    <div className="joystick-wrap">
      <div
        ref={baseRef}
        className="joystick"
        role="application"
        aria-label="Movement joystick"
        onPointerDown={(e) => {
          active.current = e.pointerId;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          update(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => { if (active.current === e.pointerId) update(e.clientX, e.clientY); }}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div className="joystick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
      </div>
      <button
        className={run ? 'run-toggle active' : 'run-toggle'}
        aria-pressed={run}
        onClick={() => {
          const next = !run;
          setRun(next);
          onMove(vec.current.x, vec.current.y, next);
        }}
      >
        {run ? 'Boost on' : 'Boost off'}
      </button>
    </div>
  );
}

function RealMinimap({
  data, route, player, selected, onPick,
}: {
  data: OsmData;
  route: [number, number][] | null;
  player: { x: number; z: number; headingDeg: number };
  selected: { x: number; z: number } | null;
  onPick: (place: OsmPlace) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d')!;
    drawOsmMap(g, canvas.width, canvas.height, data, fitView(data, canvas.width, canvas.height), {
      route, player, selected, labels: false,
    });
    g.fillStyle = '#3c4a42';
    g.font = '600 11px system-ui';
    g.fillText('N ↑', canvas.width - 34, 16);
  }, [data, route, player, selected]);

  return (
    <figure className="minimap">
      <canvas
        ref={canvasRef}
        width={320}
        height={230}
        aria-label="Minimap of the real campus from OpenStreetMap"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const view = fitView(data, 320, 230);
          const x = view.cx + (((e.clientX - rect.left) / rect.width) * 320 - 160) / view.scale;
          const z = view.cz + (((e.clientY - rect.top) / rect.height) * 230 - 115) / view.scale;
          let best: OsmPlace | null = null;
          let bestD = 60;
          for (const place of data.places) {
            const d = Math.hypot(place.x - x, place.z - z);
            if (d < bestD) { bestD = d; best = place; }
          }
          if (best) onPick(best);
        }}
      />
      <figcaption>Real minimap — {OSM_ATTRIBUTION}. Tap near a place to fly to it.</figcaption>
    </figure>
  );
}

function SchematicMinimap({
  route, player, selectedId, onPick,
}: {
  route: [number, number][] | null;
  player: { x: number; z: number; headingDeg: number };
  selectedId: string | null;
  onPick: (id: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d')!;
    const W = canvas.width;
    const H = canvas.height;
    const px = (x: number) => ((x + 220) / 500) * W;
    const pz = (z: number) => ((z + 160) / 320) * H;
    g.fillStyle = '#dcead2';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#b9d2a8';
    g.fillRect(0, 0, px(-190), H);
    g.fillStyle = '#5b7a52';
    g.font = '11px system-ui';
    g.fillText('Ghats foothills', 6, 14);
    g.fillText('N ↑', W - 30, 14);
    if (route) {
      g.strokeStyle = '#e09c00';
      g.lineWidth = 3;
      g.beginPath();
      route.forEach(([x, z], i) => (i === 0 ? g.moveTo(px(x), pz(z)) : g.lineTo(px(x), pz(z))));
      g.stroke();
    }
    for (const p of PLACES) {
      const [x, z] = p.position;
      g.fillStyle = p.id === selectedId ? '#b91c1c' : '#7c2d12';
      g.beginPath();
      g.arc(px(x), pz(z), p.id === selectedId ? 5 : 3.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#26332a';
      g.font = '9px system-ui';
      g.fillText(p.aliases[0] ?? p.name, px(x) + 5, pz(z) + 3);
    }
    const rad = (player.headingDeg * Math.PI) / 180;
    const cx = px(player.x);
    const cy = pz(player.z);
    g.fillStyle = '#1d4ed8';
    g.beginPath();
    g.moveTo(cx + Math.sin(rad) * 8, cy - Math.cos(rad) * 8);
    g.lineTo(cx + Math.sin(rad + 2.5) * 6, cy - Math.cos(rad + 2.5) * 6);
    g.lineTo(cx + Math.sin(rad - 2.5) * 6, cy - Math.cos(rad - 2.5) * 6);
    g.closePath();
    g.fill();
  }, [route, player, selectedId]);

  return (
    <figure className="minimap">
      <canvas
        ref={canvasRef}
        width={320}
        height={205}
        aria-label="Minimap of schematic campus places"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - rect.left) / rect.width) * 500 - 220;
          const z = ((e.clientY - rect.top) / rect.height) * 320 - 160;
          let best: string | null = null;
          let bestD = 42;
          for (const p of PLACES) {
            const d = Math.hypot(p.position[0] - x, p.position[1] - z);
            if (d < bestD) { bestD = d; best = p.id; }
          }
          if (best) onPick(best);
        }}
      />
      <figcaption>Minimap (schematic fallback, north up). Tap a place to focus it.</figcaption>
    </figure>
  );
}
