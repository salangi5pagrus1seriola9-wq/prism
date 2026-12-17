# Prism | PRSD Venture Due Diligence

Static, browser-based investment modeling tool. The example deal and assumptions are fictional. This public repository contains application code, not a deal database.

Open the Pages site, select a deal or start a new one, then follow Inputs, Analysis, History and IC decision. Save ledger downloads a JSON file containing **all deals and versions**. Import opens a saved ledger locally. There is no account, server-side data storage, automatic sync or autosave. Keep downloaded files in approved storage and never commit real ledgers to this public project.

Amounts are in JPY millions. Model outputs depend on user assumptions and are not investment recommendations.

## Valuation methods

1. Standard DCF
2. rNPV-DCF
3. LTV-adjusted DCF
4. VC method (comps)
5. Stage-gated DCF
6. Scenario-weighted VC: Bear, Base and Bull exit cases with probabilities you set

Every method feeds the football field, the comparison table and an adjustable weighted average. Weights express your confidence in each method and must total 100%.

## Decision aids

- **What do we need to believe?** The Bull probability at which the scenario-weighted pre-money equals the proposed pre-money.
- **Simulation tab:** a seeded Monte Carlo on the VC method (triangular distributions between your Bear and Bull inputs, 10,000 trials, seed 20260101). It shows the spread implied by your own assumptions, not a forecast.
- **Evidence status:** mark nine valuation drivers as Confirmed, Estimate (★) or Assumption (★★). Older ledgers default to Assumption. The status is saved with each version, so History shows how the evidence improves.
- **Reference ranges:** clinical phase success rates from the BIO / Informa / QLS report *Clinical Development Success Rates 2011–2020*, plus a target MOIC to IRR converter. Platform success rates and stage discount-rate ranges are the author's own working assumptions and are labelled as unverified.
- **Linked exit value:** by default, Returns, MOIC and IRR use the probability-weighted exit equity value from Scenario-weighted VC, so returns and valuation share one exit assumption. Switch to manual in Valuation inputs, or leave scenarios unset, to use the value in the deal inputs.
- **Cross-deal comparison** on the Deals screen once two or more deals have scenario inputs.

Ledgers saved by earlier versions import cleanly. Missing inputs take neutral defaults, and the new methods stay unset until you configure them.

Chart.js 4.4.9 is distributed under the MIT license. See CHART-LICENSE.md.
