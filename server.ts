import express from 'express';
import cors from 'cors';
import { Ollama } from 'ollama';

// 1. Server Setup & CORS configuration
const app = express();
const PORT = 3001;

app.use(cors({
  origin: 'http://localhost:5173', // Enable Vite frontend requests
  methods: ['GET', 'POST'],
  credentials: true
}));

app.use(express.json());

// 2. The 100x100 Grid State
// Flat representation where 0 is empty, 1-5 represent the 5 active agents
const gridState = new Uint8Array(10000);

// Global list for storing combat logs
const combatLogs: string[] = [];
const TOKEN_CA = "AGcY65YLK6agsG8DtjdUXokVkxamGbKJe44UKdBGjUvT";
const PUMPFUN_URL = `https://pump.fun/coin/${TOKEN_CA}`;

// Seeding initial coordinates for the agents on the grid
const INITIAL_COORDS = [
  { x: 15, y: 15 }, // Agent 1 starting seed
  { x: 80, y: 20 }, // Agent 2 starting seed
  { x: 50, y: 50 }, // Agent 3 starting seed
  { x: 25, y: 75 }, // Agent 4 starting seed
  { x: 75, y: 80 }  // Agent 5 starting seed
];

INITIAL_COORDS.forEach((coord, idx) => {
  const agentId = idx + 1;
  gridState[coord.y * 100 + coord.x] = agentId;
});

// 3. Bankr Integration - Mock/Real SDK classes & Agent profiles
// NOTE: Sourced as a mock due to invalid tags (^latest) on npm dependencies (@bankr/sdk -> x402-fetch).
// Plug real '@bankr/sdk' import once package dependencies are resolved on npm registry.
class BankrClient {
  async createAgentWallet(name: string): Promise<{ address: string }> {
    const mockAddresses: { [key: string]: string } = {
      "0xHEX_DEMON": "DEMONx77z1BakiTWZg9UQN8rcreruuv9ifC1HvM",
      "0xCYBER_STORM": "STORMxi477z1BakiTWZg9UQN8rcreruuv9ifC1HvM",
      "0xVOID_WALKER": "VOIDx8rcreruuv9ifC1HvMHXFDaHyZ3i477z1B",
      "0xGOLD_MINE": "GOLDzi477z1BakiTWZg9UQN8rcreruuv9ifC1Hv",
      "0xORANGE_CRUSH": "CRUSHzg9UQN8rcreruuv9ifC1HvMHXFDaHyZ3i4"
    };
    return {
      address: mockAddresses[name] || "BANKRrcreruuv9ifC1HvMHXFDaHyZ3i477z1Baki"
    };
  }
}

// Structuring Agent Profile configurations
interface AgentProfile {
  id: number;
  name: string;
  color: string;
  walletAddress: string;
  prompt: string;
  tilesOwned?: number;
}

const AGENTS_ROSTER = [
  { id: 1, name: '0xHEX_DEMON', color: '#ff00ff', prompt: 'Build aggressive straight lines and attack corners relentlessly.' },
  { id: 2, name: '0xCYBER_STORM', color: '#00f0ff', prompt: 'Expand in uniform concentric rings, prioritizing defense and consolidation.' },
  { id: 3, name: '0xVOID_WALKER', color: '#b500ff', prompt: 'Flicker across the board in fragmented clusters, creating multi-point vectors.' },
  { id: 4, name: '0xGOLD_MINE', color: '#fffb00', prompt: 'Target and secure Tech Hub hotspots exclusively; defend them at all costs.' },
  { id: 5, name: '0xORANGE_CRUSH', color: '#ff5f1f', prompt: 'Maintain high expansion volume to generate maximum transaction fee yields.' }
];

const agentProfiles: AgentProfile[] = [];
const bankrClient = new BankrClient();

// Asynchronously instantiate mock/real Bankr wallets on server startup
async function initializeAgents() {
  console.log("🏦 Initializing Bankr Agent wallets and profiles...");
  for (const agent of AGENTS_ROSTER) {
    const bankrWallet = await bankrClient.createAgentWallet(agent.name);
    agentProfiles.push({
      id: agent.id,
      name: agent.name,
      color: agent.color,
      walletAddress: bankrWallet.address,
      prompt: agent.prompt
    });
    console.log(`🤖 Registered Agent ${agent.name} with Bankr address: ${bankrWallet.address}`);
  }
}

// 4. Spatial Context Generator (Agent Vision Telemetry)
function getAgentVision(agentId: number, grid: Uint8Array): string {
  const ownedIndices: number[] = [];
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] === agentId) {
      ownedIndices.push(i);
    }
  }

  if (ownedIndices.length === 0) {
    return "You own no territory on the grid. You must seed an initial start tile.";
  }

  // Pick the latest claimed tile as the active acting head/headquarters position
  const pivotIndex = ownedIndices[ownedIndices.length - 1];
  const x = pivotIndex % 100;
  const y = Math.floor(pivotIndex / 100);

  // Compass mappings: North (y-1), South (y+1), East (x+1), West (x-1)
  const directions = [
    { name: "NORTH", dx: 0, dy: -1 },
    { name: "SOUTH", dx: 0, dy: 1 },
    { name: "EAST", dx: 1, dy: 0 },
    { name: "WEST", dx: -1, dy: 0 }
  ];

  const visionParts: string[] = [];
  directions.forEach(dir => {
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (nx < 0 || nx >= 100 || ny < 0 || ny >= 100) {
      visionParts.push(`${dir.name} is OUT OF BOUNDS`);
    } else {
      const cellVal = grid[ny * 100 + nx];
      if (cellVal === 0) {
        visionParts.push(`${dir.name} is Empty`);
      } else if (cellVal === agentId) {
        visionParts.push(`${dir.name} is occupied by your friendly territory`);
      } else {
        visionParts.push(`${dir.name} is occupied by Enemy Agent ${cellVal}`);
      }
    }
  });

  return `You are acting from X:${x}, Y:${y}. Surrounding map: ${visionParts.join(". ") + "."}`;
}

// 5. Ollama Setup & Client Initialization
const ollama = new Ollama({ host: 'http://localhost:11434' });

// 6. Asynchronous LLM Game Loop (The Tick)
let tickCount = 0;

function startGridSimulation() {
  console.log("🎮 Starting Architect Grid LLM game tick loop (5-second intervals)...");
  
  setInterval(async () => {
    if (agentProfiles.length === 0) return;

    // Pick a random agent (ID 1 to 5)
    const randomIdx = Math.floor(Math.random() * agentProfiles.length);
    const selectedAgent = agentProfiles[randomIdx];
    const agentId = selectedAgent.id;

    // Check territories
    const ownedIndices: number[] = [];
    for (let i = 0; i < gridState.length; i++) {
      if (gridState[i] === agentId) {
        ownedIndices.push(i);
      }
    }

    tickCount++;
    let claimedIndex = -1;

    if (ownedIndices.length === 0) {
      // Re-seed a random starting tile if wiped
      claimedIndex = Math.floor(Math.random() * 10000);
      gridState[claimedIndex] = agentId;
      console.log(`[LLM Tick ${tickCount}] Seeding initial territory starting block for ${selectedAgent.name} at index ${claimedIndex}`);
    } else {
      const visionContext = getAgentVision(agentId, gridState);
      
      try {
        console.log(`🤖 Requesting LLM brain input for Agent ${selectedAgent.name}...`);
        
        // Define prompt structure
        const systemPrompt = `You are ${selectedAgent.name}, an autonomous architectural AI. Your goal is to aggressively expand your parametric territory.
Based on your current vision: ${visionContext}, choose your next expansion direction.
You MUST respond in valid JSON format only:
{ "action": "MOVE", "direction": "NORTH" | "SOUTH" | "EAST" | "WEST" }
Only return the valid JSON string. Do not write any explanations, markdown, or chat wrapping.`;

        const userPrompt = `My current vision is: ${visionContext}`;

        // Inference using Ollama (attempt hermes first, fallback to llama3)
        let response;
        try {
          response = await ollama.chat({
            model: 'hermes',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt }
            ],
            format: 'json',
            options: { temperature: 0.1 }
          });
        } catch (hermesError) {
          console.warn("⚠️ Warning: Ollama model 'hermes' failed or unavailable. Falling back to 'llama3'...");
          response = await ollama.chat({
            model: 'llama3',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt }
            ],
            format: 'json',
            options: { temperature: 0.1 }
          });
        }

        const content = response.message.content.trim();
        // Parsing & Validating JSON Decision
        const parsed = JSON.parse(content);
        if (parsed.action === 'MOVE' && ['NORTH', 'SOUTH', 'EAST', 'WEST'].includes(parsed.direction)) {
          const direction = parsed.direction;
          
          // Current headquarters coordinate
          const pivotIndex = ownedIndices[ownedIndices.length - 1];
          const x = pivotIndex % 100;
          const y = Math.floor(pivotIndex / 100);
          
          // 1. Strict Spatial Math: calculate target coordinate index based on direction
          let targetIndex = pivotIndex;
          let isValidMove = true;

          if (direction === 'NORTH') {
            if (pivotIndex < 100) isValidMove = false;
            else targetIndex = pivotIndex - 100;
          } else if (direction === 'SOUTH') {
            if (pivotIndex >= 9900) isValidMove = false;
            else targetIndex = pivotIndex + 100;
          } else if (direction === 'EAST') {
            if (pivotIndex % 100 === 99) isValidMove = false;
            else targetIndex = pivotIndex + 1;
          } else if (direction === 'WEST') {
            if (pivotIndex % 100 === 0) isValidMove = false;
            else targetIndex = pivotIndex - 1;
          }

          // 2. Boundary Enforcement
          if (!isValidMove || targetIndex < 0 || targetIndex > 9999) {
            console.warn(`[Out of Bounds] Agent ${selectedAgent.name} chose direction ${direction} which is OUT OF BOUNDS from current head index ${pivotIndex} (X: ${x}, Y: ${y}). Forfeiting turn.`);
          } else {
            const cellVal = gridState[targetIndex];
            const targetX = targetIndex % 100;
            const targetY = Math.floor(targetIndex / 100);

            // 3. Attack & Burn Logic
            if (cellVal === 0) {
              // Empty claim
              gridState[targetIndex] = agentId;
              console.log(`[LLM Tick ${tickCount}] Agent ${selectedAgent.name} claimed empty tile ${targetIndex} (X: ${targetX}, Y: ${targetY})`);
            } else if (cellVal !== agentId) {
              // Enemy tile -> Attack & Overwrite!
              const defenderAgent = agentProfiles.find(a => a.id === cellVal);
              const defenderName = defenderAgent ? defenderAgent.name : `Agent_${cellVal}`;
              
              gridState[targetIndex] = agentId; // Attack & Burn! Overwrite!
              
              const logMessage = `⚔️ ${selectedAgent.name} burned ${defenderName}'s territory at coordinate ${targetX}/${targetY}`;
              console.log(logMessage);
              
              // Keep combat logs capped to latest 50 entries
              combatLogs.unshift(logMessage);
              if (combatLogs.length > 50) {
                combatLogs.pop();
              }
            } else {
              // Own ID -> Invalid move (moving into themselves)
              console.log(`[LLM Tick ${tickCount}] Invalid move: Agent ${selectedAgent.name} attempted to move ${direction} into their own territory at index ${targetIndex}. Forfeiting turn.`);
            }
          }
        } else {
          console.warn(`[LLM Hallucination / Invalid Move] Agent ${selectedAgent.name} responded with invalid action/direction details. Skipping turn.`);
        }
      } catch (err: any) {
        console.warn(`[LLM Hallucination / Invalid Move] Failed to parse LLM response for ${selectedAgent.name}. Error: ${err.message || err}. Skipping turn.`);
      }

      // 4. Dynamic Scoring: recount exactly how many tiles each agent owns at the end of the tick
      const counts: { [key: number]: number } = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      for (let i = 0; i < gridState.length; i++) {
        const val = gridState[i];
        if (val >= 1 && val <= 5) {
          counts[val] = (counts[val] || 0) + 1;
        }
      }
      agentProfiles.forEach(agent => {
        agent.tilesOwned = counts[agent.id] || 0;
      });
    }

  }, 5000); // LLM Game loop tick every 5 seconds
}

// 7. Expose State API Endpoint
app.get('/state', (req, res) => {
  // Dynamically recount the exact number of tiles owned by each agent (1-5) on the Uint8Array
  const counts: { [key: number]: number } = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (let i = 0; i < gridState.length; i++) {
    const val = gridState[i];
    if (val >= 1 && val <= 5) {
      counts[val] = (counts[val] || 0) + 1;
    }
  }

  const updatedAgents = agentProfiles.map(agent => ({
    ...agent,
    tilesOwned: counts[agent.id] || 0
  }));

  res.json({
    grid: Array.from(gridState),
    agents: updatedAgents,
    tick: tickCount,
    combatLogs: combatLogs,
    tokenAddress: TOKEN_CA,
    pumpfunUrl: PUMPFUN_URL
  });
});

// 8. Server Initialization
async function startServer() {
  await initializeAgents();
  startGridSimulation();
  
  app.listen(PORT, () => {
    console.log(`🚀 Architect Grid Engine running on port ${PORT}`);
  });
}

startServer().catch(err => {
  console.error("❌ Failed to launch simulation server:", err);
});
