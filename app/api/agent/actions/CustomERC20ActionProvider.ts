import { ActionProvider } from "@coinbase/agentkit";
import { Network } from "@coinbase/agentkit";
import { EvmWalletProvider } from "@coinbase/agentkit";


/**
 * ERC20ActionProvider is an action provider for ERC20 tokens.
 */
export class CustomERC20ActionProvider extends ActionProvider<EvmWalletProvider> {
  /**
   * Constructor for the ERC20ActionProvider.
   */
  constructor() {
    super("custom", []);
  }



  /**
   * Checks if the ERC20 action provider supports the given network.
   *
   * @param network - The network to check.
   * @returns True if the ERC20 action provider supports the network, false otherwise.
   */
  supportsNetwork = (network: Network) => network.protocolFamily === "evm";
}

export const customErc20ActionProvider = () => new CustomERC20ActionProvider();