import { config } from "../config";

/** USDT BEP20 on BNB Smart Chain */
export const USDT_BEP20_CONTRACT = "0x55d398326f99059fF775485246999027B3197955";
const BSC_RPC = "https://bsc-dataseed.binance.org";
const TRANSFER_TOPIC =
  "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

export interface CryptoPaymentConfig {
  walletAddress: string;
  currency: string;
  network: string;
  jpyPerUsdt: number;
}

export function getCryptoConfig(): CryptoPaymentConfig {
  return {
    walletAddress: config.cryptoWalletAddress,
    currency: config.cryptoCurrency,
    network: config.cryptoNetwork,
    jpyPerUsdt: config.jpyPerUsdt,
  };
}

export function jpyToUsdt(jpyAmount: number): number {
  const usdt = jpyAmount / config.jpyPerUsdt;
  return Math.ceil(usdt * 100) / 100;
}

export function isValidTxHash(hash: string): boolean {
  return /^0x[a-fA-F0-9]{64}$/.test(hash);
}

function padAddress(address: string): string {
  return "0x" + address.slice(2).toLowerCase().padStart(64, "0");
}

export async function verifyBscUsdtTransfer(
  txHash: string,
  expectedWallet: string,
  minUsdtAmount: number
): Promise<{ valid: boolean; reason?: string }> {
  try {
    const res = await fetch(BSC_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "eth_getTransactionReceipt",
        params: [txHash],
        id: 1,
      }),
      signal: AbortSignal.timeout(15000),
    });

    const data = (await res.json()) as {
      result?: {
        status?: string;
        logs?: { address: string; topics: string[]; data: string }[];
      };
    };

    const receipt = data.result;
    if (!receipt) return { valid: false, reason: "Transaction not found on BSC" };
    if (receipt.status !== "0x1") return { valid: false, reason: "Transaction failed on-chain" };

    const walletTopic = padAddress(expectedWallet);
    const minWei = BigInt(Math.round(minUsdtAmount * 1e18));

    for (const log of receipt.logs ?? []) {
      if (log.address.toLowerCase() !== USDT_BEP20_CONTRACT.toLowerCase()) continue;
      if (log.topics[0]?.toLowerCase() !== TRANSFER_TOPIC) continue;
      if (log.topics[2]?.toLowerCase() !== walletTopic.toLowerCase()) continue;

      const amount = BigInt(log.data);
      if (amount >= minWei * 95n / 100n) {
        return { valid: true };
      }
      return { valid: false, reason: "USDT amount below order total" };
    }

    return { valid: false, reason: "No USDT transfer to merchant wallet found" };
  } catch (err) {
    return { valid: false, reason: (err as Error).message };
  }
}
