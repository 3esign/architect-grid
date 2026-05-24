import { Connection, Keypair, PublicKey, Transaction, sendAndConfirmTransaction } from '@solana/web3.js';
import { PumpSdk } from '@pump-fun/pump-sdk';
import bs58 from 'bs58';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

// Load environment variables
dotenv.config();

const SOLANA_PRIVATE_KEY = process.env.SOLANA_PRIVATE_KEY;
const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

async function main() {
  console.log("==========================================");
  console.log("    SOLANA LAUNCHPAD: pump.fun $BLOCK");
  console.log("==========================================\n");

  // 0. Error Handling & File Checking
  const logoPath = "./logo.png";
  console.log("🔍 Checking for local logo file `./logo.png`...");
  if (!fs.existsSync(logoPath)) {
    console.error("❌ Error: The local logo file './logo.png' does not exist in the project root.");
    console.error("👉 Please provide the image file `./logo.png` in the project root before executing the pump.fun token launch.");
    throw new Error("Missing required local logo file './logo.png' in project root.");
  }
  console.log("✅ Local logo file found!");

  // Validate environment variables
  if (!SOLANA_PRIVATE_KEY) {
    console.error("❌ Error: SOLANA_PRIVATE_KEY is not defined in environment variables.");
    process.exit(1);
  }

  // 1. Initializing Solana Connection
  console.log("🔌 Connecting to Solana RPC endpoint...");
  const connection = new Connection(SOLANA_RPC_URL, "confirmed");
  
  try {
    const version = await connection.getVersion();
    console.log(`✅ Connected successfully! Node version: ${version["solana-core"]}`);
  } catch (err) {
    console.log("⚠️ Warning: Failed to query RPC node version. Check your connection.");
  }

  // 2. Decode Developer Keypair
  console.log("🔑 Loading developer keypair from environment...");
  let developerKeypair: Keypair;
  try {
    const trimmedKey = SOLANA_PRIVATE_KEY.trim();
    if (trimmedKey.startsWith('[')) {
      const parsedArray = JSON.parse(trimmedKey);
      developerKeypair = Keypair.fromSecretKey(Uint8Array.from(parsedArray));
    } else {
      const decoded = bs58.decode(trimmedKey);
      developerKeypair = Keypair.fromSecretKey(decoded);
    }
    console.log(`👤 Developer Address: ${developerKeypair.publicKey.toBase58()}`);
  } catch (err) {
    console.error("❌ Error: Failed to parse SOLANA_PRIVATE_KEY. Ensure it is a valid Base58 string or JSON array.");
    process.exit(1);
  }

  // Query Developer SOL Balance
  try {
    const balance = await connection.getBalance(developerKeypair.publicKey);
    console.log(`💰 Developer Balance: ${(balance / 1e9).toFixed(4)} SOL`);
  } catch (err) {
    console.log("⚠️ Warning: Failed to query wallet balance.");
  }

  // 3. Generate Game Treasury Keypair (70% Allocation)
  console.log("\n🎲 Generating new Keypair for Game Treasury...");
  const gameTreasuryKeypair = Keypair.generate();
  const gameTreasuryAddress = gameTreasuryKeypair.publicKey.toBase58();
  const gameTreasurySecretBase58 = bs58.encode(gameTreasuryKeypair.secretKey);
  
  console.log("===========================================");
  console.log("🏦 GAME TREASURY ACCOUNT DETAIL (70% SHARE)");
  console.log("===========================================");
  console.log(`Public Address: ${gameTreasuryAddress}`);
  console.log(`Secret Key (COPY & KEEP SAFE!):`);
  console.log(`${gameTreasurySecretBase58}`);
  console.log("===========================================\n");

  // 4. Generate Token Mint Keypair
  console.log("🪙 Generating Token Mint Keypair...");
  const mintKeypair = Keypair.generate();
  const mintAddress = mintKeypair.publicKey.toBase58();
  console.log(`✨ Token Mint Address: ${mintAddress}`);

  // 5. Initialize Pump.fun SDK
  console.log("🚀 Initializing Pump.fun offline instruction builder...");
  const sdk = new PumpSdk();

  // A. Prepare and Upload Metadata to IPFS
  console.log("📦 Preparing metadata Blob and uploading to pump.fun IPFS...");
  
  const fileBuffer = fs.readFileSync(logoPath);
  const fileBlob = new Blob([fileBuffer], { type: 'image/png' });

  const metadataConfig = {
    name: "Architect Block",
    symbol: "BLOCK",
    file: fileBlob,
    description: "The native currency of the Architect Grid—an autonomous, generative AI economy. Agents compete for parametric territory on a high-stakes 100x100 grid. Every move burns tokens. Every layout yields dividends. You aren't just buying a memecoin; you are buying the underlying land and compute of a living, breathing machine city. Deploy your agent. Claim your grid."
  };

  const formData = new FormData();
  formData.append("file", metadataConfig.file, "logo.png");
  formData.append("name", metadataConfig.name);
  formData.append("symbol", metadataConfig.symbol);
  formData.append("description", metadataConfig.description);
  formData.append("twitter", "");
  formData.append("telegram", "");
  formData.append("website", "");
  formData.append("showName", "true");

  let metadataUri: string;
  try {
    console.log("📤 Submitting POST request to pump.fun IPFS upload API...");
    const ipfsResponse = await fetch("https://pump.fun/api/ipfs", {
      method: "POST",
      body: formData
    });

    if (!ipfsResponse.ok) {
      const errorText = await ipfsResponse.text();
      throw new Error(`IPFS upload failed with status ${ipfsResponse.status} ${ipfsResponse.statusText}: ${errorText}`);
    }

    const ipfsResult = await ipfsResponse.json() as { metadataUri: string };
    metadataUri = ipfsResult.metadataUri;
    console.log(`✅ Metadata IPFS Upload Success! URI: ${metadataUri}`);
  } catch (uploadError: any) {
    console.error("❌ Error uploading metadata to pump.fun IPFS API:");
    console.error(uploadError);
    throw uploadError;
  }

  // 6. Build Instructions
  console.log("🛠️ Building atomic deployment instructions...");
  
  // A. Create Token Instruction
  console.log("   ➔ Building createInstruction...");
  const createIx = await sdk.createInstruction({
    mint: mintKeypair.publicKey,
    name: metadataConfig.name,
    symbol: metadataConfig.symbol,
    uri: metadataUri,
    creator: developerKeypair.publicKey,
    user: developerKeypair.publicKey
  });

  // B. Create Fee Sharing Config Instruction
  console.log("   ➔ Building createFeeSharingConfig...");
  const feeSharingConfigIx = await sdk.createFeeSharingConfig({
    creator: developerKeypair.publicKey,
    mint: mintKeypair.publicKey,
    pool: null // null for bonding curve
  });

  // C. Configure Dynamic splits (One-time locked setup)
  console.log("   ➔ Building updateFeeShares...");
  const updateFeeSharesIx = await sdk.updateFeeShares({
    authority: developerKeypair.publicKey,
    mint: mintKeypair.publicKey,
    currentShareholders: [developerKeypair.publicKey],
    newShareholders: [
      { address: gameTreasuryKeypair.publicKey, shareBps: 7000 }, // Game Treasury (70%)
      { address: developerKeypair.publicKey, shareBps: 3000 }  // Developer Wallet (30%)
    ]
  });

  // 7. Bundle into a single atomic transaction
  console.log("📦 Bundling instructions into single atomic transaction...");
  const transaction = new Transaction().add(
    createIx,
    feeSharingConfigIx,
    updateFeeSharesIx
  );
  
  transaction.feePayer = developerKeypair.publicKey;

  // 8. Sign and Submit Transaction
  console.log("📤 Submitting transaction to Solana network...");
  try {
    const signature = await sendAndConfirmTransaction(
      connection,
      transaction,
      [developerKeypair, mintKeypair], // Developer signs gas, Mint signs account creation
      { commitment: "confirmed", preflightCommitment: "confirmed" }
    );

    const solscanUrl = `https://solscan.io/tx/${signature}`;

    console.log("\n==========================================");
    console.log("🚀      TOKEN LAUNCHED SUCCESSFULLY       🚀");
    console.log("==========================================");
    console.log(`$BLOCK Mint Address:  ${mintAddress}`);
    console.log(`Game Treasury:        ${gameTreasuryAddress}`);
    console.log(`Developer Wallet:     ${developerKeypair.publicKey.toBase58()}`);
    console.log(`Transaction Signature: ${signature}`);
    console.log(`Solscan Explorer:     ${solscanUrl}`);
    console.log("==========================================\n");

  } catch (error: any) {
    console.error("\n❌ Solana Deployment Failed!");
    console.error(error);
  }
}

main();
