---
layout: note
title: Why GPUs are difficult to financialize
date: 2026-12-12
kind: Compute markets
description: Rental rates might jump before procurement. The cluster might also arrive late or have the wrong network topology. Standardized price exposure addresses the first risk.
maps: [compute, finance]
summary: A GPU rental index can hedge a price. It takes a much more specific contract to deliver a usable training cluster.
permalink: /markets/research/why-gpus-are-difficult-to-financialize/
---

A buyer can reserve 1,024 GPUs for a training run and still face two different risks. Rental rates might jump before procurement. The cluster might also arrive late or have the wrong network topology. Standardized price exposure addresses the first risk. Physical delivery depends on what the buyer can actually run.

## What an index can standardize

CME’s compute futures specifications reference hourly on-demand rental indices for H100 and B200 GPUs and use a contract unit of 730 GPU-hours. The financial settlement gives the buyer a way to take or offset exposure to movement in a reference rate. A reserved cluster can still reprice differently from the index because its geography, size, term, or service guarantees differ. That difference is basis risk. [CME Compute futures specifications](https://www.cmegroup.com/markets/energy/power/compute-futures.html)

## What a deliverable needs to specify

For a distributed training run, a quote needs enough detail to determine whether two offers are substitutes. Start with the accelerator and memory, the contiguous cluster size and interconnect, the access window, the availability commitment, and the acceptance test. Then specify whether the reservation can be assigned and what remedies apply if capacity fails the test or comes online late.

Consider two offers with the same headline price per GPU-hour. One guarantees contiguous capacity for a fixed start date. The other lets the provider place the GPUs across available hosts. Both could serve independent inference workers. For a synchronized training job, the second could deliver significantly less useful throughput. A simple time-and-price comparison would miss the difference.

## Where I would test standardization first

I would start with one recurring workload and ask two providers to quote the same acceptance test and contract terms. Measure provision time, achieved throughput, downtime, and the cost of substituting providers when one fails delivery. A transfer test would establish whether an eligible buyer can actually take over the reservation under the contract.

My working judgment is that this narrow procurement workflow is a better first test than a broad physical exchange. If comparable capacity can be verified and transferred across providers, a market has a clearer unit to trade. If it cannot, a price hedge may still be useful while physical procurement stays contract-specific.

[Explore the Compute Markets Atlas]({{ '/markets/?map=compute&view=research' | relative_url }})
