# Beaconwatch

[Open the dashboard](https://mo-anon.github.io/beaconwatch/)

Explore active Ethereum validators with 0x00 withdrawal credentials, check a public validator ID, or review the Hegotá and Izar migration plans.

![Beaconwatch dashboard](preview.png)

## Hosted updates

[GitHub Actions](https://github.com/mo-anon/beaconwatch/actions/workflows/pages.yml) rebuilds the hosted page at 00:17, 06:17, 12:17 and 18:17 UTC, on pushes to main and on manual runs. Scheduled jobs can start late. Reload the page to see the latest published snapshot. The in-app refresh button can fetch an even newer snapshot for this browser.

The workflow runs `node publish.mjs` with Node 24, checks that the finalized slot stays consistent and is under two hours old, and deploys only `dist/index.html`. If fetching fails three times, deployment is skipped and the previous site remains available. The workflow saves only finalized slot and active 0x00 count pairs on a separate [history branch](https://github.com/mo-anon/beaconwatch/blob/history/counts.json). A repeat run for the same slot adds no duplicate. The checked-in HTML is an offline copy with a fixed starting snapshot.

## History

Use **Trend** to see how many active validators still have 0x00 credentials. Select 30 days, 90 days or all available dates. Hover, touch or focus the chart and use the arrow keys to inspect observations. The change compares the first and last samples visible in that range.

- [Daily counts](src/history.json) from January 1 through December 30, 2026 are reconstructed at each UTC day's final slot. They combine PublicNode validator records with 1,614 distinct credential changes in 364 daily mainnet partitions of [ethPandaOps Xatu](https://github.com/ethpandaops/xatu-data/blob/master/schema/canonical_beacon_.md#canonical_beacon_block_bls_to_execution_change), aggregated under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- The reconstruction starts with validators still on 0x00 at the December 31 collection, including those that had exited. It adds back each converted validator up to its change slot. A validator counts at slot s when its activation epoch has begun, its exit epoch has not begun and its credential change has not occurred. Data gaps or conversions after the last daily partition and before collection could affect historical estimates.
- Checks matched [8,846 on October 22](https://blog.stake.fish/ethereum-validator-consolidation-2026/), [8,510 at slot 15,824,959 on December 8](https://ethereum-magicians.org/t/eip-8433-retire-0x00-validators/29808/3) and [8,509 on December 10](https://blog.ethereum.org/2026/12/31/disallow-new-0x00-validators). A decline in this count includes exits as well as conversions, offset by new activations.
- From December 31, 2026 the hosted trend uses actual finalized snapshots. Only the newest optional browser refresh is added locally. The chart connects observed points and does not forecast future counts.

## Offline use

Open [index.html](index.html) directly in a modern browser. This file includes all assets and the finalized Ethereum mainnet snapshot from slot 15,993,088. No server, wallet, API key or install is required.

- Select a chart bar to filter the table. Click the filter above the table to clear it. Export CSV includes every matching row across pages, in the selected sort order.
- Use the refresh icon next to the timestamp to update the snapshot manually. The dashboard streams the active validator set from PublicNode, verifies the finalized slot before and after the download, and keeps only 0x00 rows and the total count. A successful refresh uses browser storage when available and leaves the original HTML unchanged. A change of finalized slot during download requires a retry.
- Check validator sends the public index or public key to PublicNode for a head-state lookup. The live result may differ from the saved, finalized dataset. Deposit file reads public JSON locally and checks credential prefixes, padding and nonzero execution addresses. It cannot confirm address ownership, verify signatures or submit transactions. Never provide private keys or recovery phrases.
- The [Ethereum Foundation announcement](https://blog.ethereum.org/2026/12/31/disallow-new-0x00-validators) supplies the December 10 comparison and upgrade guidance. These are fixed as of December 31, 2026. A data refresh updates validator statistics only. See [EIP-8365](https://eips.ethereum.org/EIPS/eip-8365) and [Staking Launchpad](https://launchpad.ethereum.org/en/withdrawals).

## Source

Edit the files in `src/` and run `node build.mjs` to rebuild the standalone HTML. No npm dependencies are required. The bundled snapshot rows contain index, balance in Gwei, activation epoch, public key and active status suffix. The DM Sans and Lucide licenses are included in the source and HTML.
