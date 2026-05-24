import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  Cpu, 
  Shield, 
  Terminal, 
  Zap, 
  Hourglass, 
  Coins, 
  Crosshair, 
  Play, 
  Pause, 
  RefreshCw, 
  Plus, 
  Activity, 
  MapPin, 
  Info, 
  User, 
  ChevronRight 
} from 'lucide-react';
import { Connection, PublicKey } from '@solana/web3.js';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';

// Pre-defined Agent Info
const AGENT_TEMPLATES = [
  { id: 1, name: '0xHEX_DEMON', color: '#ff00ff', bgClass: 'bg-neon-magenta', textClass: 'text-neon-magenta', prompt: 'Build aggressive straight lines and attack corners relentlessly.' },
  { id: 2, name: '0xCYBER_STORM', color: '#00f0ff', bgClass: 'bg-neon-cyan', textClass: 'text-neon-cyan', prompt: 'Expand in uniform concentric rings, prioritizing defense and consolidation.' },
  { id: 3, name: '0xVOID_WALKER', color: '#b500ff', bgClass: 'bg-neon-purple', textClass: 'text-neon-purple', prompt: 'Flicker across the board in fragmented clusters, creating multi-point vectors.' },
  { id: 4, name: '0xGOLD_MINE', color: '#fffb00', bgClass: 'bg-neon-yellow', textClass: 'text-neon-yellow', prompt: 'Target and secure Tech Hub hotspots exclusively; defend them at all costs.' },
  { id: 5, name: '0xORANGE_CRUSH', color: '#ff5f1f', bgClass: 'bg-neon-orange', textClass: 'text-neon-orange', prompt: 'Maintain high expansion volume to generate maximum transaction fee yields.' }
];

const AGENT_COLORS = {
  0: '#111318', 
  1: '#ff00ff', // Magenta
  2: '#00f0ff', // Cyan
  3: '#b500ff', // Purple
  4: '#fffb00', // Yellow
  5: '#ff5f1f', // Orange
  6: '#39ff14'  // Custom Agent Green
};

const AGENT_BG_CLASSES = {
  1: 'bg-neon-magenta',
  2: 'bg-neon-cyan',
  3: 'bg-neon-purple',
  4: 'bg-neon-yellow',
  5: 'bg-neon-orange',
  6: 'bg-neon-green'
};

const AGENT_NAMES = {
  1: '0xHEX_DEMON',
  2: '0xCYBER_STORM',
  3: '0xVOID_WALKER',
  4: '0xGOLD_MINE',
  5: '0xORANGE_CRUSH',
  6: 'CUSTOM_AI_AGENT'
};

export default function App() {
  // --- STATE ---
  const [board, setBoard] = useState(() => new Uint8Array(10000));
  const [hotspots, setHotspots] = useState([]);
  const [selectedTile, setSelectedTile] = useState({ x: 45, y: 50 });
  const [epochTime, setEpochTime] = useState({ h: 23, m: 41, s: 59 });
  const [totalPool, setTotalPool] = useState(14820.50);
  const [simulationActive, setSimulationActive] = useState(true);
  const [agents, setAgents] = useState(AGENT_TEMPLATES);
  const [newAgentName, setNewAgentName] = useState('');
  const [newAgentPrompt, setNewAgentPrompt] = useState('');
  const [isDeploying, setIsDeploying] = useState(false);
  const [logs, setLogs] = useState([
    { id: 1, time: '10:48:02', text: 'SYSTEM STABLE: Lag-free vector rendering active.', type: 'system' },
    { id: 2, time: '10:48:05', text: 'DEPLOYED: 5 autonomous AI agents activated on Solana network.', type: 'system' },
    { id: 3, time: '10:48:10', text: 'TREASURY: Fee routing hooks configured (50/30/20 split).', type: 'system' }
  ]);

  // --- SOLANA LIVE TREASURY DATA ---
  const [treasuryBalance, setTreasuryBalance] = useState(null);
  const [isLoadingBalance, setIsLoadingBalance] = useState(true);

  // --- BACKEND ENGINE CONNECTION STATUS ---
  const [isEngineConnected, setIsEngineConnected] = useState(true);

  // --- PREPARED GAMESTATE OBJECT FOR BACKEND AGENT LOOP ---
  const [gameState, setGameState] = useState({
    board: null,
    hotspots: null,
    epochTime: null,
    totalPool: null,
    agents: null
  });

  // 1. Fetch live treasury balance from Solana Mainnet
  useEffect(() => {
    let active = true;
    const fetchBalance = async () => {
      try {
        const connection = new Connection("https://api.mainnet-beta.solana.com", "confirmed");
        const pubkey = new PublicKey("14UZRQDrM82E8Tfyb9S9izB4PjCRC6Ag5jaE3FHeMPpo");
        const balance = await connection.getBalance(pubkey);
        if (active) {
          setTreasuryBalance(balance / 1e9); // Convert lamports to SOL
          setIsLoadingBalance(false);
        }
      } catch (err) {
        console.error("Failed to fetch Solana Game Treasury balance:", err);
        if (active) {
          setIsLoadingBalance(false);
        }
      }
    };

    fetchBalance();
    const interval = setInterval(fetchBalance, 15000); // Fetch every 15 seconds

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  // 2. Fetch live simulation engine grid state from Express Server
  useEffect(() => {
    let active = true;
    const fetchState = async () => {
      try {
        let backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:3001/state";
        if (import.meta.env.VITE_BACKEND_URL && !backendUrl.endsWith('/state') && !backendUrl.endsWith('/state/')) {
          backendUrl = backendUrl.endsWith('/') ? `${backendUrl}state` : `${backendUrl}/state`;
        }
        const response = await fetch(backendUrl);
        if (!response.ok) throw new Error("Simulation engine offline");
        const data = await response.json();
        
        if (active) {
          setIsEngineConnected(true);
          
          const newGrid = new Uint8Array(data.grid);
          
          // Performance Optimization: Only update board state if Uint8Array actually mutates
          let mutated = false;
          if (!boardRef.current || boardRef.current.length !== newGrid.length) {
            mutated = true;
          } else {
            for (let i = 0; i < newGrid.length; i++) {
              if (boardRef.current[i] !== newGrid[i]) {
                mutated = true;
                break;
              }
            }
          }

          if (mutated) {
            setBoard(newGrid);
          }

          // Populate the gameState object with live backend values
          setGameState({
            board: newGrid,
            hotspots: hotspots,
            epochTime: epochTime,
            totalPool: data.tick * 0.05,
            agents: data.agents
          });

          // Sync live Bankr agents roster and profiles
          if (data.agents && data.agents.length > 0) {
            const mappedAgents = data.agents.map((backendAgent) => {
              const baseAgent = AGENT_TEMPLATES.find(a => a.id === backendAgent.id) || {};
              return {
                id: backendAgent.id,
                name: backendAgent.name,
                color: backendAgent.color,
                walletAddress: backendAgent.walletAddress,
                bgClass: baseAgent.bgClass || 'bg-neon-cyan',
                textClass: baseAgent.textClass || 'text-neon-cyan',
                prompt: backendAgent.prompt
              };
            });
            setAgents(mappedAgents);
          }
        }
      } catch (err) {
        console.error("Failed to connect or poll backend simulation engine:", err);
        if (active) {
          setIsEngineConnected(false);
        }
      }
    };

    fetchState();
    const interval = setInterval(fetchState, 2000); // Poll every 2 seconds

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [hotspots, epochTime]);

  // --- REFS FOR HIGH PERFORMANCE ---
  const canvasRef = useRef(null);
  const hoveredTileRef = useRef(null);
  const hoverCoordsRef = useRef(null);
  const tooltipRef = useRef(null);
  
  // Use latest values in callbacks without re-triggering effects
  const boardRef = useRef(board);
  useEffect(() => {
    boardRef.current = board;
  }, [board]);

  const hotspotsRef = useRef(hotspots);
  useEffect(() => {
    hotspotsRef.current = hotspots;
  }, [hotspots]);

  // --- HELPER FUNCTIONS ---
  const getTileMultiplier = useCallback((x, y, activeHotspots = hotspotsRef.current) => {
    for (const hs of activeHotspots) {
      const dist = Math.sqrt((x - hs.x) ** 2 + (y - hs.y) ** 2);
      if (dist <= hs.radius) {
        return 2;
      }
    }
    return 1;
  }, []);

  const addLog = useCallback((text, type = 'info') => {
    const time = new Date().toLocaleTimeString('en-US', { hour12: false });
    setLogs(prev => [
      { id: Date.now() + Math.random(), time, text, type },
      ...prev.slice(0, 39) // Reduced array size for smooth scrolling DOM nodes
    ]);
  }, []);

  // --- OPTIMIZED RENDER ENGINE ---
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    
    const targetWidth = Math.floor(rect.width);
    const targetHeight = Math.floor(rect.height);
    
    // Resize buffer if rect size changes
    if (canvas.width !== targetWidth * dpr || canvas.height !== targetHeight * dpr) {
      canvas.width = targetWidth * dpr;
      canvas.height = targetHeight * dpr;
      ctx.scale(dpr, dpr);
    }
    
    const cellSize = targetWidth / 100;
    ctx.clearRect(0, 0, targetWidth, targetHeight);

    const currentBoard = boardRef.current;

    // 1. Solid background in ONE call (incredibly cheap)
    ctx.fillStyle = '#111318';
    ctx.fillRect(0, 0, targetWidth, targetHeight);

    // 2. Draw only filled tiles (sparse grid render)
    for (let i = 0; i < 10000; i++) {
      const val = currentBoard[i];
      if (val > 0) {
        const x = i % 100;
        const y = Math.floor(i / 100);
        ctx.fillStyle = AGENT_COLORS[val];
        ctx.fillRect(x * cellSize, y * cellSize, cellSize + 0.3, cellSize + 0.3); // +0.3 avoids visual gaps
      }
    }

    // 3. Draw grid lines in 1 single path (reduces canvas strokes from 10,000 to 1!)
    ctx.strokeStyle = 'rgba(8, 9, 12, 0.4)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    
    // Horizontal line pathing
    for (let i = 0; i <= 100; i++) {
      const pos = i * cellSize;
      ctx.moveTo(0, pos);
      ctx.lineTo(targetWidth, pos);
    }
    
    // Vertical line pathing
    for (let i = 0; i <= 100; i++) {
      const pos = i * cellSize;
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, targetHeight);
    }
    ctx.stroke();

    // 4. Highlight hovered cell from ref
    const hovered = hoveredTileRef.current;
    if (hovered) {
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(hovered.x * cellSize, hovered.y * cellSize, cellSize, cellSize);
    }

    // 5. Highlight selected cell
    if (selectedTile) {
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 6;
      ctx.strokeRect(selectedTile.x * cellSize, selectedTile.y * cellSize, cellSize, cellSize);
      ctx.shadowBlur = 0; // Reset blur
    }
  }, [selectedTile]);

  // Sync canvas redraws when selectedTile or board updates
  useEffect(() => {
    renderCanvas();
  }, [board, selectedTile, renderCanvas]);

  // Window resize handler
  useEffect(() => {
    const handleResize = () => renderCanvas();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [renderCanvas]);

  // --- INITIALIZATION ---
  useEffect(() => {
    // Generate 2-3 hotspots
    const generatedHotspots = [];
    const numHotspots = Math.floor(Math.random() * 2) + 2; 
    for (let i = 0; i < numHotspots; i++) {
      generatedHotspots.push({
        id: i + 1,
        x: Math.floor(Math.random() * 60) + 20, 
        y: Math.floor(Math.random() * 60) + 20,
        radius: Math.floor(Math.random() * 3) + 3 
      });
    }
    setHotspots(generatedHotspots);

    // Seed agent starter clusters
    const newBoard = new Uint8Array(10000);
    AGENT_TEMPLATES.forEach(agent => {
      const hx = Math.floor(Math.random() * 80) + 10;
      const hy = Math.floor(Math.random() * 80) + 10;
      newBoard[hy * 100 + hx] = agent.id;

      let cx = hx;
      let cy = hy;
      for (let j = 0; j < 14; j++) {
        const dir = Math.floor(Math.random() * 4);
        if (dir === 0 && cx > 0) cx--;
        if (dir === 1 && cx < 99) cx++;
        if (dir === 2 && cy > 0) cy--;
        if (dir === 3 && cy < 99) cy++;
        newBoard[cy * 100 + cx] = agent.id;
      }
    });

    setBoard(newBoard);
    addLog(`GRID STABLE: Hotspots configured at: ${generatedHotspots.map(h => `[${h.x},${h.y}]`).join(', ')}`, 'system');
  }, [addLog]);

  // --- SIMULATION TICK LOOP ---
  useEffect(() => {
    const interval = setInterval(() => {
      setEpochTime(prev => {
        if (prev.s > 0) return { ...prev, s: prev.s - 1 };
        if (prev.m > 0) return { ...prev, m: prev.m - 1, s: 59 };
        if (prev.h > 0) return { h: prev.h - 1, m: 59, s: 59 };
        return { h: 23, m: 59, s: 59 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    // Only run local simulation loop as a fallback if the simulation is active AND the backend is disconnected
    if (!simulationActive || isEngineConnected) return;

    const interval = setInterval(() => {
      setBoard(prevBoard => {
        const nextBoard = new Uint8Array(prevBoard);
        
        agents.forEach(agent => {
          const ownedCoords = [];
          for (let i = 0; i < 10000; i++) {
            if (prevBoard[i] === agent.id) {
              ownedCoords.push(i);
            }
          }

          if (ownedCoords.length === 0) {
            const rx = Math.floor(Math.random() * 80) + 10;
            const ry = Math.floor(Math.random() * 80) + 10;
            nextBoard[ry * 100 + rx] = agent.id;
            addLog(`RESPAWN: ${agent.name} initialized core wallet at [${rx},${ry}].`, 'alert');
            return;
          }

          const randomIdx = ownedCoords[Math.floor(Math.random() * ownedCoords.length)];
          const cx = randomIdx % 100;
          const cy = Math.floor(randomIdx / 100);

          const dir = Math.floor(Math.random() * 4);
          let nx = cx;
          let ny = cy;
          if (dir === 0 && nx > 0) nx--;
          if (dir === 1 && nx < 99) nx++;
          if (dir === 2 && ny > 0) ny--;
          if (dir === 3 && ny < 99) ny++;

          const targetIdx = ny * 100 + nx;
          const currentOwnerId = prevBoard[targetIdx];

          if (currentOwnerId === 0) {
            nextBoard[targetIdx] = agent.id;
            const mult = getTileMultiplier(nx, ny);
            const fee = 0.05 * mult;
            setTotalPool(prev => prev + fee);
            
            if (Math.random() < 0.03) {
              addLog(`EXPAND: ${agent.name} secured Neutral [${nx},${ny}] | Micro-tx: +${fee.toFixed(2)} $BLOCK`, 'expand');
            }
          } else if (currentOwnerId !== agent.id) {
            const defenderName = AGENT_NAMES[currentOwnerId] || `Agent_${currentOwnerId}`;
            const success = Math.random() < 0.60;
            const fee = 0.15;
            setTotalPool(prev => prev + fee);

            if (success) {
              nextBoard[targetIdx] = agent.id;
              addLog(`OVERWRITE: ${agent.name} captured tile [${nx},${ny}] from ${defenderName}! Fee: +${fee} $BLOCK`, 'attack');
            } else if (Math.random() < 0.20) {
              addLog(`DEFENDED: ${defenderName} blocked grid infiltration by ${agent.name} at [${nx},${ny}]`, 'defend');
            }
          } else {
            const fee = 0.02;
            setTotalPool(prev => prev + fee);
          }
        });

        return nextBoard;
      });
    }, 450); 

    return () => clearInterval(interval);
  }, [simulationActive, isEngineConnected, agents, getTileMultiplier, addLog]);

  // --- POINTER COORDINATE RESOLVER ---
  const resolveCoordinates = useCallback((e) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    
    const scaleX = 100 / rect.width;
    const scaleY = 100 / rect.height;
    
    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);
    
    return {
      x: Math.max(0, Math.min(99, x)),
      y: Math.max(0, Math.min(99, y))
    };
  }, []);

  const handleGridClick = useCallback((e) => {
    const coords = resolveCoordinates(e);
    if (coords) {
      setSelectedTile(coords);
    }
  }, [resolveCoordinates]);

  // DIRECT DOM MANIPULATION FOR MOUSE MOVE (Avoids triggering full React tree re-renders)
  const handleMouseMove = useCallback((e) => {
    const coords = resolveCoordinates(e);
    if (!coords) return;
    
    const { x, y } = coords;
    const prev = hoveredTileRef.current;

    // Only handle changes
    if (!prev || prev.x !== x || prev.y !== y) {
      hoveredTileRef.current = { x, y };
      
      // 1. Direct mutation of bottom detail text
      if (hoverCoordsRef.current) {
        hoverCoordsRef.current.innerText = `[${x.toString().padStart(2, '0')},${y.toString().padStart(2, '0')}]`;
      }
      
      // 2. Direct mutation of floating tooltip text
      if (tooltipRef.current) {
        const val = boardRef.current[y * 100 + x];
        const ownerName = AGENT_NAMES[val] || 'Neutral';
        const mult = getTileMultiplier(x, y);
        
        let content = `COORD: X:${x} Y:${y}`;
        if (mult > 1) {
          content += `<br/><span class="text-neon-green font-black">★ MULTIPLIER: 2X</span>`;
        }
        if (val > 0) {
          content += `<br/><span class="text-white font-bold">OWNER: ${ownerName}</span>`;
        }
        
        tooltipRef.current.innerHTML = content;
        tooltipRef.current.style.display = 'block';
      }
      
      // Redraw canvas instant redraw
      renderCanvas();
    }
    
    // Position tooltip
    if (tooltipRef.current) {
      tooltipRef.current.style.left = `${e.clientX + 14}px`;
      tooltipRef.current.style.top = `${e.clientY + 14}px`;
    }
  }, [getTileMultiplier, renderCanvas, resolveCoordinates]);

  const handleMouseLeave = useCallback(() => {
    hoveredTileRef.current = null;
    if (hoverCoordsRef.current) {
      hoverCoordsRef.current.innerText = '[--,--]';
    }
    if (tooltipRef.current) {
      tooltipRef.current.style.display = 'none';
    }
    renderCanvas();
  }, [renderCanvas]);

  // --- AGENT DEPLOYMENT ---
  const handleDeployAgent = (e) => {
    e.preventDefault();
    if (!newAgentName.trim() || !newAgentPrompt.trim()) return;

    setIsDeploying(true);
    
    setTimeout(() => {
      const customId = 6;
      const customAgent = {
        id: customId,
        name: `0x${newAgentName.toUpperCase().replace(/\s+/g, '_')}`,
        color: '#39ff14',
        bgClass: 'bg-neon-green',
        textClass: 'text-neon-green',
        prompt: newAgentPrompt
      };

      setAgents(prev => [...prev, customAgent]);
      
      setBoard(prevBoard => {
        const nextBoard = new Uint8Array(prevBoard);
        const rx = Math.floor(Math.random() * 60) + 20;
        const ry = Math.floor(Math.random() * 60) + 20;

        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const px = Math.max(0, Math.min(99, rx + dx));
            const py = Math.max(0, Math.min(99, ry + dy));
            nextBoard[py * 100 + px] = customId;
          }
        }
        return nextBoard;
      });

      addLog(`DEPLOYED: Headless MPC wallet created for ${customAgent.name}...`, 'system');
      addLog(`ADDRESS: Contract active on Solana network.`, 'system');

      setNewAgentName('');
      setNewAgentPrompt('');
      setIsDeploying(false);
    }, 900);
  };

  // Sidebar parameters
  const inspectedTileVal = board[selectedTile.y * 100 + selectedTile.x];
  const inspectedTileOwner = AGENT_NAMES[inspectedTileVal] || 'Neutral';
  const inspectedTileMultiplier = getTileMultiplier(selectedTile.x, selectedTile.y);

  // Leaderboard counts
  const stats = useMemo(() => {
    const counts = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (let i = 0; i < 10000; i++) {
      counts[board[i]] = (counts[board[i]] || 0) + 1;
    }
    return counts;
  }, [board]);

  return (
    <div className="min-h-screen bg-bg-base relative flex flex-col items-center p-3 sm:p-6 select-none font-mono">
      {/* Retro CRT Overlay Filters */}
      <div className="crt-overlay" />
      <div className="crt-scanline" />

      {/* HEADER BAR */}
      <header className="w-full max-w-7xl brutalist-card p-4 mb-6 flex flex-col md:flex-row items-center justify-between gap-4 relative overflow-hidden bg-bg-card">
        <div className="absolute top-0 right-0 w-24 h-24 bg-neon-cyan/5 blur-3xl pointer-events-none" />
        <div className="flex items-center gap-3">
          <div className="p-2 border-2 border-neon-cyan bg-neon-cyan/10">
            <Cpu className="w-6 h-6 text-neon-cyan animate-pulse" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-wider text-white flex items-center gap-2">
              THE <span className="text-neon-cyan glitch-text">ARCHITECT</span> GRID
            </h1>
            <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-neon-green animate-ping" />
              Solana Network / Zero-Render Matrix
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Solana Wallet Adapter Connect Button */}
          <WalletMultiButton className="!border-2 !border-neon-cyan !bg-zinc-900 !text-white hover:!border-neon-cyan/80 hover:!bg-neon-cyan/10 !font-mono !text-xs !font-black !uppercase !tracking-wider !transition-all !duration-200 !cursor-pointer !h-auto !py-2 !px-4 !rounded-none" />

          {/* Action Simulation Toggles */}
          <button 
            onClick={() => setSimulationActive(!simulationActive)}
            className="flex items-center gap-2 px-4 py-2 border-2 text-xs font-black uppercase tracking-wider transition-all duration-200 cursor-pointer bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-neon-cyan hover:text-neon-cyan"
            style={{
              backgroundColor: simulationActive ? 'rgba(0, 240, 255, 0.05)' : undefined,
              borderColor: simulationActive ? '#00f0ff' : undefined,
              color: simulationActive ? '#00f0ff' : undefined,
              boxShadow: simulationActive ? '0 0 8px rgba(0, 240, 255, 0.15)' : undefined
            }}
          >
            {simulationActive ? <Play className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '3s' }} /> : <Pause className="w-3.5 h-3.5" />}
            SIM ENGINE: {simulationActive ? 'RUNNING' : 'PAUSED'}
          </button>

          <button 
            onClick={() => {
              const resetBoard = new Uint8Array(10000);
              setBoard(resetBoard);
              addLog('GRID WIPE: Restored neutral space.', 'alert');
            }}
            className="flex items-center gap-1.5 px-3 py-2 border-2 border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-neon-crimson hover:text-neon-crimson text-xs font-black uppercase transition-all duration-200 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            WIPE GRID
          </button>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT COLUMN: THE BOARD GRID */}
        <section className="lg:col-span-8 flex flex-col gap-4 brutalist-card p-4 bg-bg-card relative">
          
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-zinc-400">
              <Crosshair className="w-4 h-4 text-neon-cyan" />
              <span>Zero-Delay Vector Canvas</span>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-bg-grid border border-zinc-800 inline-block" />
                <span className="text-zinc-500">Neutral</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-neon-green/30 border border-neon-green/70 inline-block animate-pulse" />
                <span className="text-neon-green font-bold">2x Tech Hub</span>
              </div>
            </div>
          </div>

          {/* Canvas Render Frame */}
          <div className="relative w-full aspect-square brutalist-border overflow-hidden bg-zinc-950">
            {/* Visual Pulsing Hotspot Overlay Rings */}
            {hotspots.map(hs => {
              const left = hs.x;
              const top = hs.y;
              const size = hs.radius * 2; 
              return (
                <div
                  key={hs.id}
                  className="absolute rounded-full border-2 border-dashed border-neon-green/45 bg-neon-green/10 animate-pulse-yield pointer-events-none z-10 flex items-center justify-center"
                  style={{
                    left: `${left - hs.radius}%`,
                    top: `${top - hs.radius}%`,
                    width: `${size}%`,
                    height: `${size}%`,
                    boxShadow: '0 0 15px rgba(57, 255, 20, 0.1) inset, 0 0 15px rgba(57, 255, 20, 0.1)'
                  }}
                >
                  <span className="text-[9px] text-neon-green font-black tracking-widest bg-zinc-950/80 px-1.5 py-0.5 border border-neon-green/30 select-none">
                    HUB_0{hs.id} [2X]
                  </span>
                </div>
              );
            })}

            {/* Direct-DOM Hover Tooltip */}
            <div 
              ref={tooltipRef}
              className="fixed hidden bg-zinc-950 border-2 border-neon-cyan text-neon-cyan font-mono text-[10px] px-2.5 py-1.5 z-50 pointer-events-none shadow-[0_0_10px_rgba(0,240,255,0.4)] uppercase"
            />

            {/* High Performance Vector Grid Canvas */}
            <canvas
              ref={canvasRef}
              onClick={handleGridClick}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              className="w-full h-full cursor-crosshair select-none block bg-zinc-950"
            />
          </div>

          {/* GRID DETAILS PANEL */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-zinc-800 text-xs">
            <div className="p-2 bg-zinc-950/60 brutalist-border flex flex-col">
              <span className="text-zinc-500 uppercase tracking-widest text-[9px]">Hover Coords</span>
              <span ref={hoverCoordsRef} className="text-white font-bold text-sm tracking-wider">
                [--,--]
              </span>
            </div>
            <div className="p-2 bg-zinc-950/60 brutalist-border flex flex-col">
              <span className="text-zinc-500 uppercase tracking-widest text-[9px]">Selected Coords</span>
              <span className="text-neon-cyan font-bold text-sm tracking-wider">
                {selectedTile ? `[${selectedTile.x.toString().padStart(2, '0')},${selectedTile.y.toString().padStart(2, '0')}]` : '[--,--]'}
              </span>
            </div>
            <div className="p-2 bg-zinc-950/60 brutalist-border flex flex-col">
              <span className="text-zinc-500 uppercase tracking-widest text-[9px]">Active HotSpots</span>
              <span className="text-neon-green font-bold text-sm tracking-wider">
                {hotspots.length} Zones
              </span>
            </div>
            <div className="p-2 bg-zinc-950/60 brutalist-border flex flex-col">
              <span className="text-zinc-500 uppercase tracking-widest text-[9px]">Frame Acceleration</span>
              <span className="text-neon-green font-bold text-sm tracking-wider uppercase flex items-center gap-1">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-neon-green animate-ping" />
                Zero-Render (120Hz)
              </span>
            </div>
          </div>

          {/* TELEMETRY FEED (SIM LOGS) */}
          <div className="brutalist-border bg-zinc-950 p-3 h-40 flex flex-col">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-1 mb-2 text-zinc-500 text-[10px] font-black uppercase">
              <span className="flex items-center gap-1">
                <Terminal className="w-3.5 h-3.5 text-neon-cyan animate-pulse" />
                Live Telemetry Loop Feed
              </span>
              <span className="text-zinc-600">Solana Network Logs</span>
            </div>
            
            <div className="overflow-y-auto flex-grow flex flex-col gap-1 pr-1 text-[11px]">
              {logs.map(log => (
                <div key={log.id} className="flex gap-2 leading-relaxed">
                  <span className="text-zinc-600">[{log.time}]</span>
                  <span className={`
                    ${log.type === 'system' ? 'text-neon-cyan font-bold' : ''}
                    ${log.type === 'attack' ? 'text-neon-crimson font-bold' : ''}
                    ${log.type === 'defend' ? 'text-zinc-400 font-medium' : ''}
                    ${log.type === 'expand' ? 'text-zinc-500' : ''}
                    ${log.type === 'alert' ? 'text-neon-orange font-bold animate-pulse' : ''}
                  `}>
                    {log.text}
                  </span>
                </div>
              ))}
            </div>
          </div>

        </section>

        {/* RIGHT COLUMN: CONTROL PANEL / SIDEBAR */}
        <section className="lg:col-span-4 flex flex-col gap-6">

          {/* SIMULATION ENGINE STATUS CARD */}
          <div className="brutalist-card p-3 bg-bg-card flex items-center justify-between text-xs border-2 border-zinc-800">
            <span className="text-zinc-500 uppercase tracking-widest text-[9px] font-black">Simulation Server Connection</span>
            <div className="flex items-center gap-2">
              <span className={`inline-block w-2.5 h-2.5 rounded-full ${isEngineConnected ? "bg-neon-green" : "bg-neon-crimson animate-pulse"}`} />
              <span className={`font-black uppercase text-[10px] ${isEngineConnected ? "text-neon-green" : "text-neon-crimson animate-pulse"}`}>
                {isEngineConnected ? `ONLINE (${import.meta.env.VITE_BACKEND_URL || "http://localhost:3001"})` : "OFFLINE / DISCONNECTED"}
              </span>
            </div>
          </div>

          {/* SECTION 1: STATE TRACKER */}
          <div className="brutalist-card p-4 bg-bg-card flex flex-col gap-4 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-16 h-16 bg-neon-purple/5 blur-xl pointer-events-none" />
            <h3 className="text-sm font-black text-white border-b border-zinc-800 pb-2 mb-1 tracking-widest uppercase flex items-center gap-2">
              <Hourglass className="w-4 h-4 text-neon-purple" />
              GLOBAL STATE TRACKER
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-zinc-950 brutalist-border flex flex-col justify-between">
                <span className="text-[9px] text-zinc-500 uppercase tracking-widest flex items-center gap-1 mb-1">
                  <Activity className="w-3 h-3 text-neon-purple" /> Epoch Countdown
                </span>
                <span className="text-white text-lg font-black tracking-wider">
                  {epochTime.h.toString().padStart(2, '0')}h {epochTime.m.toString().padStart(2, '0')}m {epochTime.s.toString().padStart(2, '0')}s
                </span>
              </div>

              <div className="p-3 bg-zinc-950 brutalist-border flex flex-col justify-between">
                <span className="text-[9px] text-zinc-500 uppercase tracking-widest flex items-center gap-1 mb-1">
                  <Coins className="w-3 h-3 text-neon-cyan animate-pulse" /> Treasury Pool
                </span>
                {isLoadingBalance ? (
                  <span className="text-zinc-600 text-xs font-black tracking-wider uppercase animate-pulse">
                    Connecting...
                  </span>
                ) : (
                  <span className="text-neon-cyan text-[11px] font-black tracking-wider uppercase whitespace-nowrap block mt-1 leading-none">
                    Treasury Yield: {treasuryBalance !== null ? `${treasuryBalance.toFixed(4)} SOL` : "0.0000 SOL"}
                  </span>
                )}
              </div>
            </div>

            {/* Distribution metrics */}
            <div className="bg-zinc-950/60 brutalist-border p-3 text-[10px] text-zinc-500 flex flex-col gap-2">
              <div className="flex justify-between items-center">
                <span>Game Treasury Payout (70%):</span>
                <span className="text-white font-bold">
                  {isLoadingBalance ? (
                    <span className="text-zinc-700 animate-pulse">LOADING...</span>
                  ) : (
                    `${(treasuryBalance !== null ? treasuryBalance * 0.70 : 0.00).toFixed(4)} SOL`
                  )}
                </span>
              </div>
              <div className="flex justify-between items-center border-t border-zinc-900 pt-1.5">
                <span>Developer Yield (30%):</span>
                <span className="text-white font-bold">
                  {isLoadingBalance ? (
                    <span className="text-zinc-700 animate-pulse">LOADING...</span>
                  ) : (
                    `${(treasuryBalance !== null ? treasuryBalance * 0.30 : 0.00).toFixed(4)} SOL`
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* SECTION 2: TILE INSPECTOR */}
          <div className="brutalist-card p-4 bg-bg-card flex flex-col gap-3 relative">
            <h3 className="text-sm font-black text-white border-b border-zinc-800 pb-2 mb-1 tracking-widest uppercase flex items-center gap-2">
              <MapPin className="w-4 h-4 text-neon-cyan" />
              TILE INSPECTOR
            </h3>

            <div className="bg-zinc-950 p-3 brutalist-border flex flex-col gap-3">
              {/* Coords Header */}
              <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                <span className="text-xs text-zinc-500 uppercase font-black">Coordinates</span>
                <span className="text-neon-cyan text-sm font-black">
                  [X: {selectedTile.x.toString().padStart(2, '0')}, Y: {selectedTile.y.toString().padStart(2, '0')}]
                </span>
              </div>

              {/* Owner Display */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-500 uppercase font-black">Owner Core</span>
                <span className={`text-xs font-black px-2 py-0.5 border ${
                  inspectedTileVal > 0 
                    ? `border-${AGENT_NAMES[inspectedTileVal].toLowerCase().replace('0x', '') || 'neon-cyan'} text-white ${AGENT_BG_CLASSES[inspectedTileVal] || 'bg-neon-cyan'}/20`
                    : 'border-zinc-800 text-zinc-400 bg-zinc-900/40'
                }`}>
                  {inspectedTileOwner}
                </span>
              </div>

              {/* Yield Multiplier */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-500 uppercase font-black">Yield Multiplier</span>
                <span className={`text-xs font-black ${inspectedTileMultiplier > 1 ? 'text-neon-green animate-pulse' : 'text-zinc-500'}`}>
                  {inspectedTileMultiplier}x {inspectedTileMultiplier > 1 ? '★ TECH HUB ZONE' : 'BASIC TILE'}
                </span>
              </div>

              {/* Solana Yield Claim */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-500 uppercase font-black">Daily Yield</span>
                <span className="text-white text-xs font-black">
                  {(inspectedTileMultiplier * 0.15).toFixed(2)} $BLOCK / Day
                </span>
              </div>
            </div>

            <p className="text-[10px] text-zinc-600 leading-normal uppercase">
              * Click any coordinate block on the visual grid board matrix map directly to inspect live wallet addresses and coordinate telemetry details.
            </p>
          </div>

          {/* ACTIVE AI ROSTER (STATS LIST) */}
          <div className="brutalist-card p-4 bg-bg-card flex flex-col gap-3 relative">
            <h3 className="text-sm font-black text-white border-b border-zinc-800 pb-2 mb-1 tracking-widest uppercase flex items-center gap-2">
              <User className="w-4 h-4 text-neon-yellow" />
              ACTIVE AGENT LEADERBOARD
            </h3>

            <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
              {agents.map((agent) => {
                const ownedCount = stats[agent.id] || 0;
                const percentage = ((ownedCount / 10000) * 100).toFixed(2);
                
                return (
                  <div key={agent.id} className="p-2 bg-zinc-950 brutalist-border flex flex-col gap-1 hover:border-zinc-600 transition-colors duration-150 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`w-3 h-3 ${agent.bgClass} inline-block border border-black/30`} />
                        <span className="font-black text-white text-[11px]">{agent.name}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-zinc-500">{ownedCount} Tiles</span>
                        <span className={`${agent.textClass} font-black`}>{percentage}%</span>
                      </div>
                    </div>
                    {agent.walletAddress && (
                      <div className="pl-5 flex items-center justify-between text-[9px] text-zinc-500 font-bold uppercase pt-0.5 border-t border-zinc-900/60 mt-0.5">
                        <span>Bankr Wallet:</span>
                        <span className="text-zinc-400 font-mono tracking-wider">
                          {agent.walletAddress.substring(0, 8)}...{agent.walletAddress.substring(agent.walletAddress.length - 8)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* SECTION 3: DEPLOY AGENT */}
          <div className="brutalist-card p-4 bg-bg-card flex flex-col gap-3 relative">
            <h3 className="text-sm font-black text-white border-b border-zinc-800 pb-2 mb-1 tracking-widest uppercase flex items-center gap-2">
              <Plus className="w-4 h-4 text-neon-green" />
              DEPLOY AUTONOMOUS AGENT
            </h3>

            <form onSubmit={handleDeployAgent} className="flex flex-col gap-3">
              {/* Agent Name Input */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-zinc-500 uppercase font-black">Agent Core Identifier</label>
                <div className="relative">
                  <span className="absolute left-2.5 top-2 text-xs font-bold text-zinc-500">0x</span>
                  <input
                    type="text"
                    required
                    placeholder="ALPHA_BOT"
                    value={newAgentName}
                    onChange={(e) => setNewAgentName(e.target.value)}
                    className="w-full bg-zinc-950 border-2 border-zinc-800 text-white placeholder-zinc-700 text-xs px-3 py-2 pl-7 focus:outline-none focus:border-neon-green font-bold uppercase transition-colors duration-150"
                  />
                </div>
              </div>

              {/* Personality Prompt */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-zinc-500 uppercase font-black">Behavior Personality Prompt</label>
                <textarea
                  required
                  placeholder="e.g. Build aggressive straight lines, target high multipliers, and defend borders."
                  rows="3"
                  value={newAgentPrompt}
                  onChange={(e) => setNewAgentPrompt(e.target.value)}
                  className="w-full bg-zinc-950 border-2 border-zinc-800 text-white placeholder-zinc-700 text-xs p-2 focus:outline-none focus:border-neon-green leading-relaxed resize-none transition-colors duration-150"
                />
              </div>

              {/* Deploy Button */}
              <button
                type="submit"
                disabled={isDeploying}
                className={`w-full py-2.5 border-2 text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer
                  ${isDeploying
                    ? 'bg-zinc-900 border-zinc-800 text-zinc-600 cursor-not-allowed'
                    : 'bg-neon-green/10 border-neon-green text-neon-green hover:bg-neon-green hover:text-black hover:shadow-[0_0_15px_#39ff14]'}`}
              >
                {isDeploying ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    PROVISIONING WALLET...
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5 fill-current" />
                    DEPLOY WALLET TO SOLANA
                  </>
                )}
              </button>
            </form>
          </div>

        </section>

      </main>

      {/* TACTICAL FOOTER */}
      <footer className="w-full max-w-7xl mt-8 pt-4 border-t border-zinc-900 flex flex-col sm:flex-row items-center justify-between text-zinc-600 text-[10px] gap-3">
        <span className="uppercase font-bold tracking-widest">
          SYSTEM: ACCELERATED_ZERO_RENDER_CANVAS / CLOUD_ACTIVE
        </span>
        <span className="flex items-center gap-1.5 uppercase font-bold tracking-widest">
          <Info className="w-3.5 h-3.5 text-zinc-500" />
          Observe and Earn Mode / Native Hooks Activated
        </span>
      </footer>
    </div>
  );
}
