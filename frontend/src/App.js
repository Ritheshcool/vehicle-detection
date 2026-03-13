import React, { useState, useEffect, useRef } from "react";
import "./App.css";
import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "http://localhost:8001";
const API = `${BACKEND_URL}/api`;

// This component runs in the background. It silently plays the video and 
// sends frames to the backend AI to generate the alerts for the dashboard!
const HiddenProcessor = ({ videoName }) => {
  const videoRef = useRef(null);
  const processingRef = useRef(null);

  useEffect(() => {
    if (!videoName || !videoRef.current) return;
    // Muted is required for browser autoplay
    videoRef.current.play().catch(e => console.error("Autoplay blocked:", e));
  }, [videoName]);

  const processFrame = async () => {
    if (!videoRef.current) return;
    try {
      await axios.post(`${API}/process-video-frame`, {
        video_name: videoName,
        timestamp: videoRef.current.currentTime,
        alert_threshold: 5.0
      });
    } catch (e) {
      // Silently fail if frame processing fails occasionally
    }
  };

  const handlePlay = () => {
    // Process 1 frame every second to keep load manageable across multiple cameras
    processingRef.current = setInterval(processFrame, 1000);
  };

  const handlePause = () => {
    if (processingRef.current) clearInterval(processingRef.current);
  };

  useEffect(() => {
    return () => {
      if (processingRef.current) clearInterval(processingRef.current);
    };
  }, []);

  return (
    <video
      ref={videoRef}
      src={`${BACKEND_URL}/api/video/${encodeURIComponent(videoName)}`}
      muted
      loop
      onPlay={handlePlay}
      onPause={handlePause}
      // Using opacity 0 instead of display:none so the browser doesn't throttle playback
      style={{ position: 'absolute', opacity: 0, width: '1px', height: '1px', pointerEvents: 'none', zIndex: -100 }}
    />
  );
};

const SecurityDashboard = () => {
  const [violations, setViolations] = useState([]);
  const [videos, setVideos] = useState({});
  const [isInitializing, setIsInitializing] = useState(true);

  // 1. Fetch available cameras to mount the hidden processors
  useEffect(() => {
    const init = async () => {
      try {
        const res = await axios.get(`${API}/videos`);
        setVideos(res.data.videos);
      } catch (error) {
        console.error("Failed to load connected cameras", error);
      } finally {
        setIsInitializing(false);
      }
    };
    init();
  }, []);

  // 2. Continually fetch the violations list from the database
  useEffect(() => {
    const fetchViolations = async () => {
      try {
        const res = await axios.get(`${API}/violations`);
        setViolations(res.data);
      } catch (e) {
        console.error("Failed to fetch violations", e);
      }
    };
    
    fetchViolations();
    const interval = setInterval(fetchViolations, 2000);
    return () => clearInterval(interval);
  }, []);

  const resetAllAlerts = async () => {
    if(window.confirm("Are you sure you want to clear the entire security log?")) {
      try {
        await axios.post(`${API}/reset-alerts`);
        setViolations([]);
      } catch (error) {
        console.error('Error resetting alerts:', error);
      }
    }
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center text-white font-mono">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin mb-4"></div>
          <div className="text-xl tracking-widest text-red-500">INITIALIZING SECURITY SYSTEM...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-slate-300 font-sans">
      
      {/* Background AI Processors */}
      {Object.keys(videos).map(videoName => (
        <HiddenProcessor key={videoName} videoName={videoName} />
      ))}

      {/* Header */}
      <header className="bg-neutral-900 border-b border-red-900 shadow-lg shadow-red-900/20 sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-3 h-3 bg-red-600 rounded-full animate-pulse shadow-[0_0_10px_rgba(220,38,38,0.8)]"></div>
            <div>
              <h1 className="text-2xl font-black text-white tracking-wider">COMMAND CENTER</h1>
              <p className="text-red-500 text-sm font-semibold tracking-[0.2em] uppercase">Parking Enforcement Hub</p>
            </div>
          </div>
          <div className="flex items-center space-x-6">
            <div className="text-right border-r border-neutral-700 pr-6">
              <div className="text-xs text-neutral-500 uppercase font-bold tracking-wider">Active Cameras</div>
              <div className="text-xl font-bold text-emerald-400">{Object.keys(videos).length}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-neutral-500 uppercase font-bold tracking-wider">Total Violations</div>
              <div className="text-xl font-bold text-white">{violations.length}</div>
            </div>
            <button 
              onClick={resetAllAlerts}
              className="ml-4 px-4 py-2 border border-red-800 text-red-500 hover:bg-red-950 hover:text-red-400 text-sm font-bold uppercase tracking-wider rounded transition-colors"
            >
              Clear Log
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1600px] mx-auto px-6 py-8">
        
        <div className="mb-8 flex items-end justify-between">
          <h2 className="text-3xl font-light text-white tracking-tight">Violation <span className="font-bold">LogBook</span></h2>
          <div className="text-sm font-mono text-neutral-400">
            SYSTEM STATUS: <span className="text-emerald-500">ONLINE</span>
          </div>
        </div>

        {violations.length === 0 ? (
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-20 flex flex-col items-center justify-center text-center">
            <div className="w-20 h-20 mb-6 bg-neutral-800 rounded-full flex items-center justify-center">
               <svg className="w-10 h-10 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
               </svg>
            </div>
            <h3 className="text-2xl font-medium text-white mb-2">Perimeter Secure</h3>
            <p className="text-neutral-500 max-w-md">No parking violations detected across any of the active camera feeds. The system is actively scanning for intruders.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {violations.map((violation) => (
              <div key={violation.id} className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden hover:border-red-900/50 hover:shadow-lg hover:shadow-red-900/10 transition-all group">
                {/* Snapshot Image */}
                <div className="relative aspect-video bg-black border-b border-neutral-800">
                  {violation.snapshot_url ? (
                    <img 
                      src={`${BACKEND_URL}${violation.snapshot_url}`} 
                      alt="Violation Evidence"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-neutral-700 font-mono text-xs">
                      [NO EVIDENCE ATTACHED]
                    </div>
                  )}
                  {/* Badge */}
                  <div className="absolute top-3 left-3 bg-red-600 text-white text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded shadow-lg backdrop-blur-md">
                    Violation
                  </div>
                </div>

                {/* Details */}
                <div className="p-5">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h4 className="font-mono text-red-500 text-lg font-bold leading-none mb-1">
                        VEHICLE #{violation.vehicle_id}
                      </h4>
                      <p className="text-xs text-neutral-500 font-medium uppercase tracking-wider truncate max-w-[200px]" title={violation.location}>
                        CAM: {violation.location}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-white font-mono text-sm leading-none mb-1">
                        {new Date(violation.timestamp).toLocaleTimeString([], { hour12: false })}
                      </div>
                      <div className="text-xs text-neutral-500 font-medium">
                        {new Date(violation.timestamp).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  <div className="bg-neutral-950 rounded p-3 text-sm">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-neutral-500">Offense</span>
                      <span className="text-white">Restricted Zone</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-neutral-500">Dwell Time</span>
                      <span className="text-red-400 font-mono">{violation.duration.toFixed(1)}s</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default function App() {
  return <SecurityDashboard />;
}