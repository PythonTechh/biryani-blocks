import { z } from "zod";
import { DynamicStructuredTool } from "@langchain/core/tools";
import { CdpClient } from "@coinbase/cdp-sdk";
import { EvmWalletProvider } from "@coinbase/agentkit";

/**
 * Input schema for address token balances tool.
 */
const AddressTokenBalancesSchema = z
  .object({
    address: z.string().describe("The wallet address to get the token balances for"),
    tokenAddress: z.string().optional().describe("Optional: specific token contract address to filter results. If not provided, returns all tokens."),
  })
  .strip()
  .describe("Get the token balances for an address, optionally filtered by a specific token contract address");

/**
 * Standalone tool for getting token balances for an address
 */
export const addressTokenBalancesTool = new DynamicStructuredTool({
  name: "CustomERC20ActionProvider_address_token_balances_new",
  description: `
    This tool takes in a wallet address and gives you all token balances for that address. 
    Optionally accepts a specific token contract address to filter results for just that token.
    IMPORTANT: Return ONLY the token balances in this exact format: USDC: 1000.50 (USD Coin) ETH: 2.5 (Ethereum). Do NOT include address, network, or any other text.
    `,
  schema: AddressTokenBalancesSchema,
  func: async (args: { address: string; tokenAddress?: string }): Promise<string> => {
    try {
      const address = args.address;
      const tokenAddress = args.tokenAddress;
      
      // Initialize CDP client using environment variables
      const cdpApiKeyId = process.env.CDP_API_KEY_ID;
      const cdpApiKeySecret = process.env.CDP_API_KEY_SECRET;
      
      if (!cdpApiKeyId || !cdpApiKeySecret) {
        throw new Error("CDP API credentials not found in environment variables");
      }

      const cdp = new CdpClient({
        apiKeyId: cdpApiKeyId,
        apiKeySecret: cdpApiKeySecret,
      });

      // Use CDP SDK listTokenBalances method
      const networkId = process.env.NETWORK_ID || 'base-mainnet';
      const balances = await cdp.evm.listTokenBalances({
        address: address as `0x${string}`,
        network: "base",
        pageSize: 100,
      });
      console.log("balances response:", {
        totalBalances: balances.balances.length,
        nextPageToken: balances.nextPageToken,
        balances: balances.balances.map(b => ({
          token: {
            contractAddress: b.token.contractAddress,
            symbol: b.token.symbol,
            name: b.token.name,
            decimals: b.token.decimals
          },
          amount: {
            amount: b.amount.amount?.toString(),
            decimals: b.amount.decimals
          }
        }))
      });
      const tokenBalances: Record<string, any> = {};

      // Process token balances from CDP SDK response
      for (const balance of balances.balances) {
        if (balance.amount.amount && parseFloat(balance.amount.amount.toString()) > 0) {
          // If tokenAddress is specified, filter for only that token
          if (tokenAddress && balance.token.contractAddress?.toLowerCase() !== tokenAddress.toLowerCase()) {
            continue;
          }
          
          const symbol = balance.token.symbol || balance.token.contractAddress?.slice(0, 8) || 'UNKNOWN';
          tokenBalances[symbol] = {
            contractAddress: balance.token.contractAddress || 'native',
            name: balance.token.name || 'Unknown Token',
            symbol: symbol,
            decimals: Number(balance.amount.decimals) || 18,
            balance: balance.amount.amount.toString(),
            balanceFormatted: balance.amount.amount.toString()
          };
        }
      }

      // Format response for better readability
      if (Object.keys(tokenBalances).length === 0) {
        return tokenAddress 
          ? `No balance found for token ${tokenAddress} at address ${address}`
          : `No token balances found for address ${address}`;
      }

      let response = ``;
      
      const tokenEntries = Object.entries(tokenBalances);
      for (let i = 0; i < tokenEntries.length; i++) {
        const [symbol, tokenData] = tokenEntries[i];
        response += `${symbol}: ${tokenData.balanceFormatted} (${tokenData.name})`;
        if (i < tokenEntries.length - 1) {
          response += ` `;
        }
      }

      return response;

    } catch (error) {
      return `Error getting token balances: ${error}`;
    }
  }
});
