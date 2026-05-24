import { createFlaunch, BuyBackManagerAddress } from '@flaunch/sdk';
import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts';
import { base, baseSepolia } from 'viem/chains';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const PRIVATE_KEY = process.env.PRIVATE_KEY;
const BASE_RPC_URL = process.env.BASE_RPC_URL;

async function main() {
  console.log("==========================================");
  console.log("      THE ARCHITECT GRID: TOKEN LAUNCH");
  console.log("==========================================\n");

  // Validate environment variables
  if (!PRIVATE_KEY) {
    console.error("❌ Error: PRIVATE_KEY is not defined in environment variables.");
    process.exit(1);
  }
  if (!BASE_RPC_URL) {
    console.error("❌ Error: BASE_RPC_URL is not defined in environment variables.");
    process.exit(1);
  }

  // 1. Initializing clients
  console.log("🔌 Initializing connection to Base chain...");
  
  // Detect Sepolia dynamically or fallback to base
  const isSepolia = BASE_RPC_URL.includes("sepolia") || BASE_RPC_URL.includes("84532");
  const targetChain = isSepolia ? baseSepolia : base;
  
  console.log(`🔗 Target Chain: ${targetChain.name} (Chain ID: ${targetChain.id})`);
  
  const publicClient = createPublicClient({
    chain: targetChain,
    transport: http(BASE_RPC_URL),
  });

  console.log("🔑 Reconstituting deployer wallet client from Private Key...");
  const formattedKey = PRIVATE_KEY.startsWith("0x") ? PRIVATE_KEY : `0x${PRIVATE_KEY}`;
  const account = privateKeyToAccount(formattedKey as `0x${string}`);
  console.log(`👤 Deployer Address: ${account.address}`);
  
  try {
    // Check balance of deployer
    const balance = await publicClient.getBalance({ address: account.address });
    const balanceEth = Number(balance) / 1e18;
    console.log(`💰 Deployer Balance: ${balanceEth.toFixed(4)} ETH`);
  } catch (err) {
    console.log("⚠️ Warning: Failed to query wallet balance. Check your RPC node connection.");
  }

  const walletClient = createWalletClient({
    account,
    chain: targetChain,
    transport: http(BASE_RPC_URL),
  });

  // 2. Initialize Flaunch SDK
  console.log("🚀 Initializing Flaunch Read-Write SDK instance...");
  const flaunchWrite = createFlaunch({
    publicClient: publicClient as any,
    walletClient: walletClient as any,
  });

  // 3. Configure Parameter Targets
  console.log("\n📐 Setting Token & Fee Parameters...");
  
  // A. Generate random game treasury wallet address
  console.log("🎲 Generating programmatically valid random address for Game Treasury...");
  const randomKey = generatePrivateKey();
  const tempAccount = privateKeyToAccount(randomKey);
  const gameTreasuryAddress = tempAccount.address;
  console.log(`🏦 Placeholder Game Treasury Address: ${gameTreasuryAddress}`);

  // B. Get BuyBackManager address for active chain
  const buybackAddress = (BuyBackManagerAddress as any)[targetChain.id.toString()] as `0x${string}`;
  if (!buybackAddress) {
    console.error(`❌ Error: Flaunch BuyBackManager not configured for chain ID ${targetChain.id}`);
    process.exit(1);
  }
  console.log(`🔄 Flaunch BuyBackManager Address: ${buybackAddress}`);

  // C. Log routing percentages
  console.log("📊 Configured dynamic fee-splitting distribution:");
  console.log("   - 50% ➔ Game Treasury (Player payouts)");
  console.log("   - 30% ➔ Auto-buyback / Progressive Bid Wall (Uniswap Liquidity)");
  console.log("   - 20% ➔ Developer Wallet (Deployer core)");

  // 4. Submit Flaunch Deployment
  console.log("\n📦 Deploying memecoin token to Flaunch protocol...");
  
  try {
    const txHash = await flaunchWrite.flaunchWithSplitManager({
      name: "Architect Block",
      symbol: "BLOCK",
      tokenUri: "https://ipfs.io/ipfs/QmS8y9c1Q2w3e4r5t6y7u8i9o0p1q2w3e4r5t6y7u8i9o", // Metadata URI placeholder
      fairLaunchPercent: 0, // deprecated, must set to 0
      fairLaunchDuration: 1800, // 30 minutes
      initialMarketCapUSD: 30000, // $30k launch valuation
      creator: account.address,
      creatorFeeAllocationPercent: 100, // allocate 100% of trading fees to split manager
      creatorSplitPercent: 20, // Deployer share (20%)
      managerOwnerSplitPercent: 0,
      splitReceivers: [
        { address: gameTreasuryAddress, percent: 50 }, // Game Treasury share (50%)
        { address: buybackAddress, percent: 30 } // Auto-buybacks (30%)
      ]
    });

    console.log(`📤 Transaction submitted! Hash: ${txHash}`);
    console.log("⏳ Waiting for on-chain block confirmations...");
    
    const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
    console.log(`✅ Transaction successfully included in Block #${receipt.blockNumber}!`);
    console.log(`⛽ Gas Used: ${receipt.gasUsed.toString()}`);

    // 5. Parse Deployed Token Address from logs
    console.log("🔍 Parsing transaction event logs...");
    const eventData = await flaunchWrite.getPoolCreatedFromTx(txHash);
    
    if (eventData && eventData.memecoin) {
      const tokenAddress = eventData.memecoin;
      const explorerUrl = isSepolia 
        ? `https://sepolia.basescan.org/token/${tokenAddress}`
        : `https://basescan.org/token/${tokenAddress}`;
        
      console.log("\n==========================================");
      console.log("🚀      TOKEN LAUNCHED SUCCESSFULLY       🚀");
      console.log("==========================================");
      console.log(`Token Address:   ${tokenAddress}`);
      console.log(`Explorer Link:   ${explorerUrl}`);
      console.log("==========================================\n");
    } else {
      console.warn("⚠️ Warning: Token deployed, but failed to parse PoolCreated log from transaction.");
      console.log(`Transaction Hash: ${txHash}`);
    }

  } catch (error: any) {
    console.error("\n❌ Deployment Failed!");
    console.error(error);
  }
}

main();
